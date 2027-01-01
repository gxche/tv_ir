"""把 plugin/ 打包成 tv-remote.ocpkg（zip）。build.json 是內容的雜湊，開著的觀看頁靠它發現改版。"""
import hashlib, json, pathlib, zipfile

here = pathlib.Path(__file__).parent


def build(out=here / "tv-remote.ocpkg"):
    files = [(f.relative_to(here / "plugin").as_posix(), f) for f in sorted((here / "plugin").rglob("*")) if f.is_file()]
    digest = hashlib.sha256()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for name, f in files:
            digest.update(name.encode() + b"\0" + f.read_bytes())
            z.write(f, name)
        z.writestr("public/build.json", json.dumps({"build": digest.hexdigest()[:16]}))


if __name__ == "__main__":
    build()
