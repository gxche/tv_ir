"""用假的 Arduino 測試遙控服務，不需要硬體：python -m unittest discover tests"""
import os, pathlib, sys, tempfile, threading, time, types, unittest, urllib.error, urllib.request

sent = []


class FakeSerial:
    def __init__(self, *a, **k): self.q, self.timeout = [b"READY\r\n"], 1
    def reset_input_buffer(self): self.q = []
    def write(self, b):
        sent.append(int(b.decode().split(":")[5], 16))
        self.q = [b"DBG:x\r\n", b"SENT\r\n"]   # 部分韌體會先印除錯訊息
    def readline(self): return self.q.pop(0) if self.q else b""
    def close(self): pass


sys.modules["serial"] = types.SimpleNamespace(Serial=FakeSerial, SerialException=type("SerialException", (Exception,), {}))
os.environ["DATA_DIR"] = tempfile.mkdtemp()
os.environ["KEEPALIVE_URL"] = "https://sso.example.com/me"
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / "service"))
import tv_remote as t

nec = lambda c: 0xFF00 | c << 16 | (c ^ 255) << 24


class Service(unittest.TestCase):
    def setUp(self):
        t.KEY_GAP = t.LIST_CLOSE = 0
        t.codes = {k: nec(i) for i, k in enumerate(t.KEYS)}
        t.list_open, t.last_power = False, -t.POWER_GUARD
        sent.clear()

    def test_tune_pads_to_three_digits(self):
        t.do_tune(13)
        self.assertEqual(sent, [t.codes[d] for d in "013"])
        self.assertEqual(t.current, 13)

    def test_open_channel_list_is_closed_before_tuning(self):
        t.do_key("ok")
        t.do_tune(2)
        self.assertEqual(sent, [t.codes[k] for k in ("ok", "ok", "0", "0", "2")])

    def test_second_power_press_is_rejected(self):
        t.do_key("power")
        with self.assertRaises(t.Oops):
            t.do_key("power")
        self.assertEqual(len(sent), 1)

    def test_keys_are_refused_while_recording(self):
        server = t.ThreadingHTTPServer(("127.0.0.1", 0), t.Handler)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        post = lambda path: urllib.request.urlopen(f"http://127.0.0.1:{server.server_port}{path}", data=b"")
        t.last_rec = {"end": time.time() + 60}
        self.addCleanup(setattr, t, "last_rec", None)
        for path in ("/tune/5", "/key/power", "/key/ok"):
            with self.assertRaises(urllib.error.HTTPError) as e:
                post(path)
            self.assertEqual(e.exception.code, 423)
            e.exception.close()
        self.assertEqual(sent, [])
        req = urllib.request.Request(f"http://127.0.0.1:{server.server_port}/tune/5", b"", {"X-Recorder": "1"})
        urllib.request.urlopen(req).close()   # 預約錄影自己轉台
        t.last_rec = None
        post("/tune/5").close()
        self.assertEqual(len(sent), 6)

    def test_unreachable_recorder_keeps_last_answer_until_it_ends(self):
        self.addCleanup(setattr, t, "REC_LOCK", "")
        self.addCleanup(setattr, t, "last_rec", None)
        t.REC_LOCK = "http://127.0.0.1:9/lock"
        t.last_rec = {"end": time.time() + 60}
        self.assertTrue(t.recording())
        t.last_rec = {"end": time.time() - 1}
        self.assertIsNone(t.recording())

    def test_page_gets_the_keepalive_url(self):
        self.assertEqual(t.state()["links"]["keepalive"], "https://sso.example.com/me")
        self.assertEqual(t.state()["links"]["login"], "")   # 沒設定就是空的，觀看頁不會送

    def test_only_standard_nec(self):
        self.assertTrue(t.is_nec(nec(5)))
        self.assertFalse(t.is_nec(0x12345678))


if __name__ == "__main__":
    unittest.main()
