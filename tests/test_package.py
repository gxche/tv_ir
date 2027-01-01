"""打包內容與 manifest。執行：python -m unittest discover tests"""
import json, pathlib, struct, sys, tempfile, unittest, zipfile

ROOT = pathlib.Path(__file__).parent.parent
sys.path.insert(0, str(ROOT))
import build_plugin

PUBLIC = ROOT / "plugin" / "public"


def png_size(path):
    head = path.read_bytes()[:24]
    assert head[:8] == b"\x89PNG\r\n\x1a\n", path
    return struct.unpack(">II", head[16:])


class Package(unittest.TestCase):
    def pack(self):
        with tempfile.TemporaryDirectory() as d:
            out = pathlib.Path(d) / "x.ocpkg"
            build_plugin.build(out)
            with zipfile.ZipFile(out) as z:
                return {n: z.read(n) for n in z.namelist()}

    def test_contents(self):
        files = self.pack()
        m = json.loads(files["plugin.manifest.json"])
        for f in m["scripts"] + m["styles"]:
            self.assertIn("assets/" + f, files)
        self.assertEqual(m["scripts"][0], "live.js")   # clip.js、client.js 會用到
        self.assertLess(m["scripts"].index("client.js"), m["scripts"].index("pwa.js"))   # pwa.js 要用 client.js 建的元素
        self.assertLess(m["styles"].index("client.css"), m["styles"].index("pwa.css"))
        for f in ("sw.js", "sw-off.js", "manifest.json", "apple-touch-icon.png"):
            self.assertIn("public/" + f, files)

    def test_build_changes_only_with_content(self):
        a, b = self.pack(), self.pack()
        self.assertEqual(a["public/build.json"], b["public/build.json"])
        f = PUBLIC / "test-tmp.txt"
        f.write_text("x")
        try:
            self.assertNotEqual(a["public/build.json"], self.pack()["public/build.json"])
        finally:
            f.unlink()

    def test_manifest(self):
        m = json.loads((PUBLIC / "manifest.json").read_text(encoding="utf-8"))
        self.assertEqual((m["name"], m["display"], m["id"], m["start_url"], m["scope"]), ("數位電視", "standalone", "/", "/", "/"))
        for purpose in ("any", "maskable"):
            self.assertEqual({i["sizes"] for i in m["icons"] if i["purpose"] == purpose}, {"192x192", "512x512"})
        for i in m["icons"]:
            self.assertEqual("%dx%d" % png_size(PUBLIC / i["src"].removeprefix("/plugins/tv-remote/")), i["sizes"])
        self.assertEqual(png_size(PUBLIC / "apple-touch-icon.png"), (180, 180))


if __name__ == "__main__":
    unittest.main()
