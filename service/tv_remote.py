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
                                               ("keepalive", "KEEPALIVE_URL"))}
# up / down 是頻道 +/-；nav_up / nav_down 是選單的上下鍵
KEYS = ["power", "up", "down", "ok", "nav_up", "nav_down", *"0123456789"]
SAME_OK = ({"up", "nav_up"}, {"down", "nav_down"})   # 有些遙控器這兩組是同一個訊號
DIGITS = 3         # 機上盒面板顯示三位數，補零後不必等輸入逾時
KEY_GAP = 0.35     # 連續按鍵的間隔秒數
LIST_CLOSE = 1.5   # 關閉頻道列表後，等機上盒能接受數字鍵的秒數
POWER_GUARD = 5    # 開關機是同一個鍵，短時間內的第二次會抵銷第一次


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
learning = {"key": None, "status": "idle", "message": ""}
last_power = -POWER_GUARD
list_open = False   # 由 OK 鍵的次數推算；用實體遙控器開關列表時會不準
busy = threading.Lock()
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


def is_nec(raw):
    """韌體只會重組「位址、反碼、指令、反碼」這種標準 NEC。"""
    b = [raw >> s & 0xFF for s in (0, 8, 16, 24)]
    return b[0] ^ b[1] == 0xFF and b[2] ^ b[3] == 0xFF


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


def press(key):
    raw = codes[key]
    reply = next(talk(f"SEND:0:0x0:0x0:32:0x{raw:08X}:0", [2]))
    if reply != "SENT":
        raise Oops(503, "紅外線發射失敗")


def need(*keys):
    if any(k not in codes for k in keys):
        raise Oops(409, "這個按鍵還沒學習，請到後台設定")


def set_current(n):
    global current
    current = n
    save("current", n)


def close_list():
    """頻道列表開著時機上盒會忽略數字鍵與頻道 +/-；OK 會選定並關閉列表。"""
    global list_open
    if list_open:
        press("ok")
        list_open = False
        time.sleep(LIST_CLOSE)


def do_key(key):
    global last_power, list_open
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
    if key == "ok":
        list_open = not list_open
    elif key == "power":
        list_open = False
    if key != "power":
        set_current(None)   # 不知道實際跳到哪一台


def do_tune(n):
    if not 0 < n < 10 ** DIGITS:
        raise Oops(400, "頻道號碼不正確")
    digits = str(n).zfill(DIGITS)
    need(*digits)
    set_current(None)
    close_list()
    for i, d in enumerate(digits):
        if i:
            time.sleep(KEY_GAP)
        press(d)
    set_current(n)


def do_learn(key):
    def finish(status, message=""):
        learning.update(status=status, message=message)
    try:
        # talk 是產生器：WAITING、CODE:...、DONE
        lines = talk("LEARN_POWER", [2, 7, 2])
        if next(lines) != "WAITING":
            return finish("error", "接收器沒有進入學習模式")
        reply = next(lines)
        if not reply.startswith("CODE:"):
            return finish("error", "沒收到訊號，請靠近接收器再按一次" if "TIMEOUT" in reply else "訊號無法辨識，請再按一次")
        next(lines, None)
        raw = int(reply.split(":")[5], 16)
        same = [k for k, v in codes.items() if v == raw and k != key and {k, key} not in SAME_OK]
        if not is_nec(raw):
            return finish("error", "這支遙控器不是標準 NEC 格式，韌體無法重送")
        if same:
            return finish("error", f"和已學習的「{same[0]}」相同，請確認按對按鍵")
        codes[key] = raw
        save("codes", codes)
        finish("ok")
    except Oops as e:
        finish("error", str(e))
    finally:
        busy.release()


def start_learn(key):
    if key not in KEYS:
        raise Oops(404, "沒有這個按鍵")
    learning.update(key=key, status="waiting", message="")
    threading.Thread(target=do_learn, args=(key,), daemon=True).start()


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
    return {"learned": [k for k in KEYS if k in codes], "keys": KEYS, "channels": channels,
            "current": current, "learning": learning,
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
        if not busy.acquire(blocking=False):
            return self.reply(409, {"error": "遙控器忙碌中，請稍候"})
        held = True
        try:
            # 預約錄影自己要開機、轉台；Owncast 外掛不會轉送這個標頭，觀眾帶不進來
            if action in ("key", "tune") and not self.headers.get("X-Recorder") and recording():
                raise Oops(423, "錄影中，不能轉台或關機")
            if action == "key":
                do_key(arg)
            elif action == "tune":
                do_tune(int(arg))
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
