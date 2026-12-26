"""把 plugin/ 打包成 tv-remote.ocpkg（zip）。"""
import pathlib, zipfile
here = pathlib.Path(__file__).parent
with zipfile.ZipFile(here / "tv-remote.ocpkg", "w", zipfile.ZIP_DEFLATED) as z:
    for f in sorted((here / "plugin").rglob("*")):
        if f.is_file():
            z.write(f, f.relative_to(here / "plugin").as_posix())
