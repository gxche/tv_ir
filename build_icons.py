"""畫 App 圖示（plugin/public/*.png）。只有改圖才需要執行，要先 pip install pillow。"""
import pathlib
from PIL import Image, ImageDraw

OUT = pathlib.Path(__file__).parent / "plugin" / "public"
S = 2048   # 先畫大張再縮小，邊緣才平滑


def draw(art, rounded):
    """art：電視佔整張的比例。rounded：自己帶圓角，其他由系統裁切。"""
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    bg = "#1c1c1c"
    d.rounded_rectangle((0, 0, S - 1, S - 1), S * .22 if rounded else 0, fill=bg)
    k = S * art / 100   # 以下用 100×100 的格子，電視置中
    p = lambda x, y: (S / 2 + (x - 50) * k, S / 2 + (y - 50) * k)
    box = lambda a, b, c, e: (*p(a, b), *p(c, e))

    def line(*pts):   # 圓頭粗線
        w = 7 * k
        for a, b in zip(pts, pts[1:]):
            d.line((*p(*a), *p(*b)), fill="#fff", width=round(w))
        for q in pts:
            x, y = p(*q)
            d.ellipse((x - w / 2, y - w / 2, x + w / 2, y + w / 2), fill="#fff")

    line((32, 9), (50, 27), (68, 9))                                          # 天線
    d.rounded_rectangle(box(4, 25, 96, 88), 13 * k, fill="#fff")              # 外殼
    d.rounded_rectangle(box(12, 33, 88, 80), 6 * k, fill=bg)                  # 螢幕
    d.polygon([p(42, 44), p(42, 69), p(63, 56.5)], fill="#fff")               # 播放
    return im


for name, size, art, rounded in (("icon-192", 192, .68, True), ("icon-512", 512, .68, True),
                                 ("maskable-192", 192, .56, False), ("maskable-512", 512, .56, False),
                                 ("apple-touch-icon", 180, .64, False)):
    im = draw(art, rounded).resize((size, size), Image.LANCZOS)
    (im if rounded else im.convert("RGB")).save(OUT / f"{name}.png", optimize=True)
