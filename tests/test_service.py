"""用假的 Arduino 測試遙控服務，不需要硬體：python -m unittest discover tests"""
import json, os, pathlib, sys, tempfile, threading, time, types, unittest, urllib.error, urllib.request

sent = []
heard = []   # 接收器依序會回的學習結果；空的就是一直等


class FakeSerial:
    def __init__(self, *a, **k): self.q, self.timeout = [b"READY\r\n"], 1
    def reset_input_buffer(self): self.q = []
    def write(self, b):
        if b == b"LEARN_POWER\n":
            self.q = [b"WAITING\r\n"]
            self.learning = True
            return
        self.learning = False
        sent.append(int(b.decode().split(":")[5], 16))
        self.q = [b"DBG:x\r\n", b"SENT\r\n"]   # 部分韌體會先印除錯訊息
    def readline(self):
        if self.q:
            return self.q.pop(0)
        end = time.time() + 5
        while getattr(self, "learning", False) and time.time() < end:
            if heard:
                self.learning, self.q = False, [b"DONE\r\n"]
                return heard.pop(0).encode() + b"\r\n"
            time.sleep(.005)
        return b""
    def close(self): pass


sys.modules["serial"] = types.SimpleNamespace(Serial=FakeSerial, SerialException=type("SerialException", (Exception,), {}))
os.environ["DATA_DIR"] = tempfile.mkdtemp()
os.environ["KEEPALIVE_URL"] = "https://sso.example.com/me"
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / "service"))
import tv_remote as t

nec = lambda c, addr=0: addr | (addr ^ 255) << 8 | c << 16 | (c ^ 255) << 24
code = lambda raw, bits=32, proto=7: f"CODE:{proto}:0x0:0x0:{bits}:0x{raw:X}"


class Service(unittest.TestCase):
    def setUp(self):
        t.KEY_GAP = t.LIST_CLOSE = 0
        t.codes = {k: nec(i) for i, k in enumerate(t.KEYS)}
        t.list_open = t.observed = False
        t.menu = ""
        t.last_power = t.last_sent = -60
        sent.clear(); heard.clear()

    def serve(self):
        """啟動真的 HTTP 服務，回傳 post(path, recorder)，結果是 (狀態碼, 內容)。"""
        server = t.ThreadingHTTPServer(("127.0.0.1", 0), t.Handler)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)

        def post(path, recorder=False):
            req = urllib.request.Request(f"http://127.0.0.1:{server.server_port}{path}", b"", {"X-Recorder": "1"} if recorder else {})
            try:
                with urllib.request.urlopen(req) as r:
                    return r.status, json.load(r)
            except urllib.error.HTTPError as e:
                with e:
                    return e.code, json.load(e)
        return post

    def learn(self, key, *replies):
        """學一個鍵，依序餵接收器的回應，回傳最後的 learning。"""
        t.aim_at(key)
        for reply in replies:
            self.assertTrue(t.busy.acquire(timeout=2))
            t.start_learn(key)
            heard.append(reply)
            self.settle()
        return dict(t.learning)

    def settle(self):
        self.assertTrue(t.busy.acquire(timeout=7))   # 學習執行緒結束才會放開
        t.busy.release()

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
        post = self.serve()
        t.last_rec = {"end": time.time() + 60}
        self.addCleanup(setattr, t, "last_rec", None)
        for path in ("/tune/5", "/key/power", "/key/ok"):
            self.assertEqual(post(path)[0], 423)
        self.assertEqual(sent, [])
        self.assertEqual(post("/tune/5", recorder=True)[0], 200)   # 預約錄影自己轉台
        t.last_rec = None
        self.assertEqual(post("/tune/5")[0], 200)
        self.assertEqual(len(sent), 7)   # 最後一次是錄影服務轉台，會先送返回

    def test_new_keys_are_refused_while_recording(self):
        post = self.serve()
        t.last_rec = {"end": time.time() + 60}
        self.addCleanup(setattr, t, "last_rec", None)
        for key in t.KEYS:
            self.assertEqual(post("/key/" + key)[0], 423, key)
        self.assertEqual(sent, [])

    def test_keys_that_may_change_channel_make_it_unknown(self):
        for key in t.KEYS:
            t.current = 5
            t.last_power = -60
            t.do_key(key)
            self.assertEqual(t.current, 5 if key in ("power", "left", "right", "info", "guide", "audio") else None, key)

    def test_guide_is_closed_before_tuning(self):
        t.do_key("guide")
        t.do_key("ok")
        t.do_tune(2)
        self.assertEqual(sent, [t.codes[k] for k in ("guide", "ok", "back", "0", "0", "2")])
        sent.clear()
        t.do_tune(3)   # 已經關了，不再多送
        self.assertEqual(len(sent), 3)
        del t.codes["back"]
        t.do_key("guide")
        t.do_tune(4)
        self.assertEqual(sent[3:5], [t.codes["guide"]] * 2)

    def test_info_and_audio_menus_are_closed_before_tuning(self):
        for key in ("info", "audio"):
            sent.clear()
            t.do_key(key)
            t.do_tune(2)
            self.assertEqual(sent, [t.codes[k] for k in (key, "back", "0", "0", "2")])
            sent.clear()
            t.do_key(key)
            t.do_key("back")   # 自己關了就不多送：沒有選單時返回鍵會跳到上一台
            t.do_tune(2)
            self.assertEqual(sent, [t.codes[k] for k in (key, "back", "0", "0", "2")])

    def test_recorder_always_closes_menus_opened_with_the_real_remote(self):
        post = self.serve()
        self.assertEqual(post("/tune/2", recorder=True)[0], 200)
        self.assertEqual(sent, [t.codes[k] for k in ("back", "0", "0", "2")])
        sent.clear()
        self.assertEqual(post("/tune/2")[0], 200)   # 觀眾轉台不用，免得先閃過上一台
        self.assertEqual(sent, [t.codes[k] for k in ("0", "0", "2")])
        sent.clear()
        del t.codes["back"]
        self.assertEqual(post("/tune/2", recorder=True)[0], 200)
        self.assertEqual(len(sent), 3)

    def test_observed_channel_updates_without_sending(self):
        post = self.serve()
        t.set_current(2)
        self.assertEqual(post("/observed/8")[0], 403)   # 沒有錄影服務的標頭
        self.assertEqual(t.current, 2)
        status, d = post("/observed/8", recorder=True)
        self.assertEqual((status, d["current"], d["observed"]), (200, 8, True))
        self.assertEqual(t.load("current", None), 8)
        for path in ("/observed/0", "/observed/1000", "/observed/x", "/observed/"):
            self.assertEqual(post(path, recorder=True)[0], 400, path)
        self.assertEqual(sent, [])
        self.assertFalse(post("/tune/5")[1]["observed"])

    def test_observed_works_while_recording(self):
        post = self.serve()
        t.last_rec = {"end": time.time() + 60}
        self.addCleanup(setattr, t, "last_rec", None)
        self.assertEqual(post("/observed/9", recorder=True)[1]["current"], 9)

    def test_old_picture_does_not_undo_a_tune(self):
        post = self.serve()
        post("/tune/5")
        self.assertEqual(post("/observed/2", recorder=True)[0], 409)
        self.assertEqual(post("/observed/5", recorder=True)[0], 200)   # 相同就沒事
        self.assertFalse(t.observed)
        t.last_sent = time.monotonic() - t.SETTLE - 1
        self.assertEqual(post("/observed/2", recorder=True)[1]["current"], 2)

    def test_learning_results(self):
        del t.codes["left"], t.codes["mute"]
        for reply, reason in (("ERROR:TIMEOUT", "timeout"), ("ERROR:UNKNOWN_PROTOCOL", "unknown"),
                              (code(0xE0E0F00F), "unsupported"),            # Samsung，位址重複兩次
                              (code(nec(9) & 0xFFFFFFF, 28), "unsupported"),   # LG，28 位元
                              (code(nec(t.KEYS.index("ok"))), "duplicate"), ("garbage", "unknown")):
            got = self.learn("left", reply)
            self.assertEqual((got["status"], got["reason"]), ("error", reason), reply)
            self.assertNotIn("left", t.codes)
        self.assertEqual(self.learn("left", code(nec(t.KEYS.index("ok"))))["same"], "ok")
        got = self.learn("left", code(nec(200)))
        self.assertEqual((got["status"], got["reason"], t.codes["left"]), ("ok", "", nec(200)))
        self.assertEqual(t.load("codes", {})["left"], nec(200))
        self.assertEqual(self.learn("mute", code(nec(3, addr=4)))["reason"], "other_device")   # 標準 NEC，但不是機上盒的
        self.assertEqual(t.codes["mute"], nec(3, addr=4))

    def test_codes_of_removed_keys_are_ignored(self):
        t.codes["fav1"] = nec(230)   # 舊版學過、現在沒有的鍵還留在檔案裡
        s = t.state()
        self.assertFalse([k for k in s["keys"] + s["learned"] if k.startswith("fav")])
        for act in (t.do_key, t.aim_at):
            with self.assertRaises(t.Oops) as e:
                act("fav1")
            self.assertEqual(e.exception.status, 404)
        self.assertEqual(self.learn("info", code(nec(230)))["status"], "ok")   # 不會被當成重複
        self.assertEqual(t.load("codes", {})["fav1"], nec(230))   # 碼不刪

    def test_volume_shares_the_arrow_codes(self):
        for k in ("left", "right", "vol_up", "vol_down"):
            del t.codes[k]
        s = t.state()
        self.assertEqual(s["shared"], {"vol_up": "right", "vol_down": "left"})   # 都沒學：學左右就好
        self.assertFalse({"vol_up", "vol_down"} & set(s["learned"]))
        with self.assertRaises(t.Oops):
            t.do_key("vol_up")
        self.learn("left", code(nec(220)))
        self.learn("right", code(nec(221)))
        s = t.state()
        self.assertLessEqual({"vol_up", "vol_down"}, set(s["learned"]))
        self.assertNotIn("vol_up", t.codes)   # 沿用左右的，重學左右也會跟著變
        t.do_key("vol_up")
        t.do_key("vol_down")
        self.assertEqual(sent, [nec(221), nec(220)])
        self.assertEqual(self.learn("vol_up", code(nec(221)))["status"], "ok")   # 再按一次也可以
        self.assertEqual(self.learn("right", code(nec(221)))["status"], "ok")
        # 其他重複照舊擋下
        for key, raw in (("vol_up", nec(220)), ("vol_down", nec(221)), ("right", nec(220)), ("info", nec(221)), ("vol_down", t.codes["ok"])):
            self.assertEqual(self.learn(key, code(raw))["reason"], "duplicate", key)
        # 音量是自己的訊號時就用自己的
        self.assertEqual(self.learn("vol_up", code(nec(222)))["status"], "ok")
        self.assertEqual(t.state()["shared"], {"vol_down": "left"})
        sent.clear()
        t.do_key("vol_up")
        self.assertEqual(sent, [nec(222)])

    def test_skip_and_stop_take_over_the_running_listen(self):
        post = self.serve()
        for k in ("scan", "eco"):
            del t.codes[k]
        self.assertEqual(post("/learn/scan")[1]["learning"]["status"], "waiting")
        self.assertEqual(post("/key/ok")[0], 409)
        self.assertEqual(post("/learn/nope")[0], 404)
        self.assertEqual(post("/learn/eco")[1]["learning"]["key"], "eco")   # 跳過：不必等韌體逾時
        heard.append(code(nec(210)))
        self.settle()
        self.assertEqual(t.codes["eco"], nec(210))
        self.assertNotIn("scan", t.codes)
        post("/learn/scan")
        self.assertEqual(post("/learn")[1]["learning"]["status"], "idle")   # 停止：之後收到的不算
        heard.append(code(nec(211)))
        self.settle()
        self.assertNotIn("scan", t.codes)
        self.assertEqual(t.learning["status"], "idle")

    def test_recorder_waits_for_learning(self):
        post = self.serve()
        post("/learn/scan")
        threading.Timer(.3, heard.append, ["ERROR:TIMEOUT"]).start()
        self.assertEqual(post("/tune/5", recorder=True)[0], 200)
        self.assertEqual(len(sent), 4)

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
        self.assertEqual(t.state()["links"]["live"], "")
        self.assertEqual(t.state()["links"]["login"], "")   # 沒設定就是空的，觀看頁不會送

    def test_only_standard_nec(self):
        self.assertTrue(t.is_nec(nec(5)))
        self.assertFalse(t.is_nec(0x12345678))
        self.assertFalse(t.is_nec(nec(5), 28))


if __name__ == "__main__":
    unittest.main()
