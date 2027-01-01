"""機上盒紅外線遙控服務，韌體見 firmware/tv_ir/tv_ir.ino。"""
import json, os, threading, time, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import serial

PORT = os.environ.get("SERIAL_PORT", "/dev/ttyUSB0")
DATA = os.environ.get("DATA_DIR", "/data")
REC_LOCK = os.environ.get("REC_LOCK_URL", "")   # 選用：錄影服務，錄影中不接受按鍵
# 選用：給觀看頁用的網址。有 login 就表示要登入才能操作，由前面的反向代理把關（見 README）
LINKS = {k: os.environ.get(v, "") for k, v in (("login", "LOGIN_URL"), ("logout", "LOGOUT_URL"),
                                               ("rec", "REC_API_URL"), ("library", "LIBRARY_URL"),
                                               ("keepalive", "KEEPALIVE_URL"), ("live", "LIVE_URL"))}
# up / down 是頻道 +/-；nav_up / nav_down 是選單的上下鍵
KEYS = ["power", "up", "down", "ok", "nav_up", "nav_down", *"0123456789",
        "back", "info", "guide", "audio",
        "scan", "eco", "picture", "left", "right", "vol_up", "vol_down", "mute"]   # 這一行外掛只讓後台使用，原因見 README
MENUS = {"guide", "info", "audio"}
STAY = {"power", "left", "right", *MENUS}   # 不會換頻道的按鍵；其他的按了就不知道是哪一台
SHARED = {"vol_up": "right", "vol_down": "left"}   # 沒開選單時左右就是調音量；沒有單獨學過音量就用左右的碼
SAME_OK = ({"up", "nav_up"}, {"down", "nav_down"}, *({k, v} for k, v in SHARED.items()))   # 有些遙控器這幾組是同一個訊號
DIGITS = 3         # 機上盒面板顯示三位數，補零後不必等輸入逾時
KEY_GAP = 0.35     # 連續按鍵的間隔秒數
LIST_CLOSE = 1.5   # 關閉頻道列表後，等機上盒能接受數字鍵的秒數
POWER_GUARD = 5    # 開關機是同一個鍵，短時間內的第二次會抵銷第一次
SETTLE = 20        # 轉台後這段時間，從畫面認出來的可能還是舊頻道
LEARN_WAIT = 8     # 錄影服務的指令最多等學習放開遙控器幾秒（韌體一次學習約 5 秒）


class Oops(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status


def load(name, default):
    try:
        with open(f"{DATA}/{name}.json", encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return default


def save(name, value):
    tmp = f"{DATA}/{name}.tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(value, f, ensure_ascii=False, indent=1)
    os.replace(tmp, f"{DATA}/{name}.json")


codes = load("codes", {})
channels = load("channels", [])
current = load("current", None)
observed = False    # current 是從畫面認出來的，不是網頁選的
# reason：timeout、unknown、unsupported、duplicate（same 是重複的那個鍵）、device
learning = {"key": None, "status": "idle", "message": "", "reason": "", "same": ""}
last_power = last_sent = -60
list_open = False   # 由 OK 鍵的次數推算；用實體遙控器開關列表時會不準
menu = ""           # 開著的選單是哪個鍵打開的；節目表、資訊、聲音選單同樣會擋住數字鍵
busy = threading.Lock()
aim = threading.Lock()   # 保護 learning 與 armed
armed = False       # 韌體正在等訊號，中途不能取消，只能改成學別的鍵
port = None
last_rec = upcoming = None


def recording():
    """錄影服務回報的 {"end": 時間}，沒在錄影則為 None。問不到時沿用上次結果，過了結束時間就失效。"""
    global last_rec, upcoming
    if REC_LOCK:
        try:
            with urllib.request.urlopen(REC_LOCK, timeout=1) as r:
                d = json.load(r)
            last_rec, upcoming = d["recording"], d.get("upcoming")   # upcoming：即將自動轉台的預約
        except (OSError, ValueError, KeyError):
            upcoming = None
            if last_rec and last_rec["end"] < time.time():
                last_rec = None
    return last_rec


def is_nec(raw, bits=32):
    """韌體只會重組「位址、反碼、指令、反碼」這種標準 NEC。其他格式它收得到、也會回報，但送不出去。"""
    b = [raw >> s & 0xFF for s in (0, 8, 16, 24)]
    return bits == 32 and b[0] ^ b[1] == 0xFF and b[2] ^ b[3] == 0xFF


def talk(line, timeouts):
    """送一行指令並依序讀回應；斷線後會重新開啟序列埠。"""
    global port
    try:
        if port is None:
            port = serial.Serial(PORT, 9600, timeout=4)   # 開啟時 Arduino 會重開機
            if port.readline().strip() != b"READY":
                raise serial.SerialException("no READY")
        port.reset_input_buffer()
        port.write(line.encode() + b"\n")
        for t in timeouts:
            port.timeout = t
            line = "DBG:"
            while line.startswith("DBG:"):   # 板子上的韌體會夾帶除錯訊息
                line = port.readline().decode("ascii", "ignore").strip()
            yield line
    except (serial.SerialException, OSError) as e:
        print("serial:", e)
        if port:
            port.close()
        port = None
        raise Oops(503, "紅外線發射器沒有回應，請檢查 USB 線")


def code_of(key):
    """按鍵碼，沒學過是 None。"""
    return codes.get(key, codes.get(SHARED.get(key)))


def press(key):
    raw = code_of(key)
    reply = next(talk(f"SEND:0:0x0:0x0:32:0x{raw:08X}:0", [2]))
    if reply != "SENT":
        raise Oops(503, "紅外線發射失敗")


def need(*keys):
    if any(code_of(k) is None for k in keys):
        raise Oops(409, "這個按鍵還沒學習，請到後台設定")


def set_current(n, seen=False):
    global current, observed
    current, observed = n, seen
    save("current", n)


def observe(n):
    """錄影服務從畫面認出的頻道：只更新顯示，不送出任何按鍵。"""
    if not 0 < n < 10 ** DIGITS:
        raise Oops(400, "頻道號碼不正確")
    if n == current:
        return
    if time.monotonic() - last_sent < SETTLE:
        raise Oops(409, "剛轉台，請稍後再回報")
    set_current(n, seen=True)


def close_list(sure=False):
    """頻道列表或選單開著時機上盒會忽略數字鍵與頻道 +/-；OK 會選定並關閉列表，選單用返回鍵關。
    sure：可能有人用實體遙控器開了選單，這裡不會知道，所以一律先關。沒有選單時返回鍵會跳到上一台，只能用在接著就會輸入台號的時候。"""
    global list_open, menu
    if list_open or menu or sure and "back" in codes:
        press("ok" if list_open else "back" if "back" in codes else menu)
        list_open, menu = False, ""
        time.sleep(LIST_CLOSE)


def do_key(key):
    global last_power, last_sent, list_open, menu
    if key not in KEYS:
        raise Oops(404, "沒有這個按鍵")
    need(key)
    if key == "power":
        if time.monotonic() - last_power < POWER_GUARD:
            raise Oops(429, "電源指令剛送出，請稍等")
        last_power = time.monotonic()
    if key in ("up", "down"):
        close_list()
    press(key)
    last_sent = time.monotonic()
    if key == "ok":
        list_open = not list_open and not menu   # 在選單裡按 OK 不會打開頻道列表
    elif key in MENUS:
        list_open, menu = False, key
    elif key in ("power", "back"):
        list_open, menu = False, ""
    if key not in STAY:
        set_current(None)   # 不知道實際跳到哪一台


def do_tune(n, sure=False):
    global last_sent
    if not 0 < n < 10 ** DIGITS:
        raise Oops(400, "頻道號碼不正確")
    digits = str(n).zfill(DIGITS)
    need(*digits)
    set_current(None)
    close_list(sure)
    for i, d in enumerate(digits):
        if i:
            time.sleep(KEY_GAP)
        press(d)
    last_sent = time.monotonic()
    set_current(n)


def judge(reply):
    """韌體學習的結果。回傳要更新到 learning 的內容，成功時存下按鍵碼。"""
    key, bad = learning["key"], lambda reason, message, same="": dict(status="error", reason=reason, message=message, same=same)
    if "TIMEOUT" in reply:
        return bad("timeout", "沒收到訊號")
    if not reply.startswith("CODE:"):
        return bad("unknown", "收到訊號，但認不出格式")
    bits, raw = int(reply.split(":")[4]), int(reply.split(":")[5], 16)
    if not is_nec(raw, bits):
        return bad("unsupported", "這個鍵不是標準 NEC 格式，發射器送不出這種訊號")
    same = [k for k, v in codes.items() if v == raw and k in KEYS and k != key and {k, key} not in SAME_OK]
    if same:
        return bad("duplicate", "和已學習的按鍵相同", same[0])
    codes[key] = raw
    save("codes", codes)
    # 數字鍵一定是機上盒的；裝置碼不同就是給別台用的
    other = "1" in codes and codes["1"] & 0xFFFF != raw & 0xFFFF
    return dict(status="ok", reason="other_device" if other else "", same="",
                message="裝置碼和機上盒的不同，可能是給電視用的" if other else "")


def do_learn():
    global armed
    try:
        # talk 是產生器：WAITING、CODE:...、DONE
        lines = talk("LEARN_POWER", [2, 7, 2])
        if next(lines) != "WAITING":
            raise Oops(503, "接收器沒有進入學習模式")
        reply = next(lines)
        if reply.startswith("CODE:"):
            next(lines, None)
        if not reply:
            raise Oops(503, "接收器沒有回應，請檢查 USB 線")
        with aim:
            armed = False
            if learning["key"]:   # 沒有就是已停止
                learning.update(judge(reply))
    except (Oops, ValueError, IndexError) as e:
        with aim:
            armed = False
            if learning["key"]:
                learning.update(status="error", reason="device", message=str(e) if isinstance(e, Oops) else "接收器的回應看不懂")
    finally:
        busy.release()


def aim_at(key):
    """學習中改成學另一個鍵（跳過），key 是空的就停止。回傳現在是否正在等訊號。"""
    if key and key not in KEYS:
        raise Oops(404, "沒有這個按鍵")
    with aim:
        if armed or not key:
            learning.update(key=key or None, status="waiting" if key else "idle", message="", reason="", same="")
        return armed


def start_learn(key):
    global armed
    with aim:
        armed = True
        learning.update(key=key, status="waiting", message="", reason="", same="")
    threading.Thread(target=do_learn, daemon=True).start()


def set_channels(rows):
    global channels
    clean = {}
    for r in rows:
        n, name = int(r["number"]), str(r["name"]).strip()[:20]
        if not 0 < n < 10 ** DIGITS or not name:
            raise ValueError
        clean[n] = {"number": n, "name": name}
    channels = [clean[n] for n in sorted(clean)]
    save("channels", channels)


def state():
    return {"learned": [k for k in KEYS if code_of(k) is not None], "keys": KEYS, "channels": channels,
            "shared": {k: v for k, v in SHARED.items() if code_of(k) == codes.get(v)},   # 學了後者就不用再學前者
            "current": current, "observed": observed, "learning": learning,
            "recording": recording(), "upcoming": upcoming, "links": LINKS}


class Handler(BaseHTTPRequestHandler):
    def reply(self, status, body):
        data = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        self.reply(200, state()) if self.path == "/state" else self.reply(404, {"error": "not found"})

    def do_POST(self):
        body = self.rfile.read(int(self.headers.get("Content-Length") or 0))
        action, _, arg = self.path.strip("/").partition("/")
        recorder = self.headers.get("X-Recorder")   # 錄影服務；Owncast 外掛不會轉送這個標頭，觀眾帶不進來
        held = False
        try:
            if action == "learn" and (aim_at(arg) or not arg):
                return self.reply(200, state())
            held = busy.acquire(timeout=LEARN_WAIT if recorder and armed else 0)   # 預約錄影不能因為有人在學按鍵而轉不了台
            if not held:
                raise Oops(409, "遙控器忙碌中，請稍候")
            # 預約錄影自己要開機、轉台
            if action in ("key", "tune") and not recorder and recording():
                raise Oops(423, "錄影中，不能轉台或關機")
            if action == "observed":
                if not recorder:
                    raise Oops(403, "只接受錄影服務的回報")
                observe(int(arg))
            elif action == "key":
                do_key(arg)
            elif action == "tune":
                do_tune(int(arg), sure=bool(recorder))   # 預約錄影一定要轉得過去
            elif action == "channels":
                set_channels(json.loads(body))
            elif action == "learn":
                start_learn(arg)
                held = False   # 由學習執行緒釋放
            else:
                raise Oops(404, "not found")
            self.reply(200, state())
        except Oops as e:
            self.reply(e.status, {"error": str(e)})
        except (ValueError, KeyError, TypeError):
            self.reply(400, {"error": "內容格式不正確"})
        finally:
            if held:
                busy.release()

    def log_message(self, fmt, *args):
        if self.command == "POST":
            print(fmt % args)


if __name__ == "__main__":
    ThreadingHTTPServer(("", 5000), Handler).serve_forever()
