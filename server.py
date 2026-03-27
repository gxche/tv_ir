import json
import os
import threading
from datetime import datetime
from functools import wraps

import serial
import serial.tools.list_ports
from flask import Flask, jsonify, render_template, abort

app = Flask(__name__)

CODES_FILE    = os.path.join(os.path.dirname(__file__), "ir_codes.json")
VALID_BUTTONS = {"power", "up", "down"}
ARDUINO_VIDS  = {0x2341, 0x1A86, 0x10C4}   # Official Arduino, CH340, CP2102

serial_lock = threading.Lock()
arduino: serial.Serial | None = None


# ---------------------------------------------------------------------------
# Serial helpers
# ---------------------------------------------------------------------------

def find_arduino_port() -> str | None:
    for port in serial.tools.list_ports.comports():
        if port.vid in ARDUINO_VIDS:
            return port.device
        desc = (port.description or "").lower()
        if any(k in desc for k in ("arduino", "ch340", "cp210")):
            return port.device
    return None


def connect_arduino() -> serial.Serial | None:
    port = find_arduino_port()
    if port is None:
        print("[WARN] Arduino not detected. Connect Arduino and restart.")
        return None
    try:
        ser = serial.Serial(port, 9600, timeout=1)
        print(f"[INFO] Connected to Arduino on {port}")
        return ser
    except serial.SerialException as e:
        print(f"[WARN] Could not open {port}: {e}")
        return None


def require_arduino(f):
    @wraps(f)
    def wrapper(*args, **kwargs):
        if arduino is None or not arduino.is_open:
            return jsonify({"status": "error", "message": "Arduino not connected"}), 503
        return f(*args, **kwargs)
    return wrapper


def serial_readline(timeout_s: float = 6.0) -> str:
    """Read one response line from Arduino, ignoring empty lines."""
    deadline = datetime.now().timestamp() + timeout_s
    while datetime.now().timestamp() < deadline:
        if arduino.in_waiting:
            line = arduino.readline().decode("utf-8", errors="ignore").strip()
            if line:
                return line
    return ""


# ---------------------------------------------------------------------------
# IR codes helpers
# ---------------------------------------------------------------------------

def load_codes() -> dict:
    if not os.path.exists(CODES_FILE):
        return {"power": None, "up": None, "down": None}
    with open(CODES_FILE, "r") as f:
        return json.load(f)


def save_codes(codes: dict) -> None:
    with open(CODES_FILE, "w") as f:
        json.dump(codes, f, indent=2)


PROTOCOL_NAMES = {
    1: "PULSE_DISTANCE", 2: "PULSE_WIDTH",  3: "DENON",          4: "DISH",
    5: "JVC",            6: "LG",           7: "LG2",             8: "LEGO_PF",
    9: "NEC",           10: "NEC2",        11: "ONKYO",          12: "PANASONIC",
   13: "RC5",           14: "RC6",         15: "SAMSUNG",        16: "SAMSUNG48",
   17: "SAMSUNG_LG",   18: "SHARP",       19: "SONY",           20: "KASEIKYO",
   21: "KASEIKYO_DENON", 22: "KASEIKYO_SHARP", 23: "KASEIKYO_JVC", 24: "KASEIKYO_MITSUBISHI",
}


def parse_code_line(line: str) -> dict:
    # Format: CODE:PROTO:0xADDR:0xCMD:BITS:0xRAWDATA
    parts   = line[len("CODE:"):].split(":")
    proto   = int(parts[0])
    addr    = int(parts[1], 16)
    cmd     = int(parts[2], 16)
    bits    = int(parts[3])
    rawdata = int(parts[4], 16) if len(parts) > 4 else 0
    return {
        "protocol":      proto,
        "protocol_name": PROTOCOL_NAMES.get(proto, f"PROTO_{proto}"),
        "address":       addr,
        "command":       cmd,
        "bits":          bits,
        "rawdata":       rawdata,
        "learned_at":    datetime.now().isoformat(timespec="seconds"),
    }


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@app.route("/")
def index():
    return render_template("index.html")


@app.route("/codes")
def get_codes():
    return jsonify(load_codes())


@app.route("/learn/<button>", methods=["POST"])
@require_arduino
def learn(button: str):
    if button not in VALID_BUTTONS:
        abort(400)

    with serial_lock:
        arduino.reset_input_buffer()
        arduino.write(f"LEARN_{button.upper()}\n".encode())
        arduino.flush()

        line = serial_readline(3.0)
        if line != "WAITING":
            return jsonify({"status": "error", "message": line or "timeout"}), 500

        code_line = serial_readline(6.0)
        if not code_line.startswith("CODE:"):
            return jsonify({"status": "error", "message": code_line or "timeout"}), 500

        serial_readline(2.0)   # consume DONE

    try:
        code = parse_code_line(code_line)
    except Exception as e:
        return jsonify({"status": "error", "message": f"Parse error: {e}"}), 500

    codes = load_codes()
    codes[button] = code
    save_codes(codes)
    return jsonify({"status": "ok", "code": code})


@app.route("/send/<button>", methods=["POST"])
@require_arduino
def send(button: str):
    if button not in VALID_BUTTONS:
        abort(400)

    codes = load_codes()
    code  = codes.get(button)
    if code is None:
        return jsonify({"status": "error", "message": "尚未學習此按鍵"}), 400

    proto   = code["protocol"]
    addr    = code["address"]
    cmd     = code["command"]
    bits    = code.get("bits", 32)
    rawdata = code.get("rawdata", 0)

    cmd_str = f"SEND:{proto}:0x{addr:04X}:0x{cmd:04X}:{bits}:0x{rawdata:08X}:0\n"

    with serial_lock:
        arduino.reset_input_buffer()
        arduino.write(cmd_str.encode())
        arduino.flush()
        response = serial_readline(2.0)

    if response == "SENT":
        return jsonify({"status": "ok"})
    else:
        return jsonify({"status": "error", "message": response or "timeout"}), 500


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    arduino = connect_arduino()
    app.run(host="0.0.0.0", port=5000, debug=False)
