"""Build every logo and icon file from one shape.

    pip install fonttools brotli pillow playwright && playwright install chromium
    python tools/wrapped-2026/logo.py

Vectors go to frontend/public/brand, icons and link-preview images to frontend/public.
"""
import io, os
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = ROOT / "frontend/public"
BRAND = PUBLIC / "brand"
BRAND.mkdir(exist_ok=True)
LIME, INK = "#dcfb4d", "#0a080d"
NS = 'xmlns="http://www.w3.org/2000/svg"'


def m(color, width=3.6):
    """The M, drawn on a 30 x 30 grid and centred at 15, 15."""
    return (f'<path d="M6 22V8l5.5 8L15 10l3.5 6L24 8v14" fill="none" stroke="{color}" stroke-width="{width}" '
            'stroke-linejoin="round" stroke-linecap="round"/>')


def tile(radius=8, scale=1.0, width=3.6):
    shift = 15 * (1 - scale)
    return (f'<rect width="30" height="30" rx="{radius}" fill="{LIME}"/>'
            f'<g transform="translate({shift:g} {shift:g}) scale({scale})">{m(INK, width)}</g>')


def svg(body, w=30, h=30, label="MoviesWrapped"):
    return f'<svg {NS} viewBox="0 0 {w:g} {h:g}" role="img" aria-label="{label}">{body}</svg>\n'


font = instantiateVariableFont(TTFont(ROOT / "frontend/src/app/fonts/Figtree-latin.woff2"), {"wght": 800})


def words(text, color, x, baseline, size):
    """Text as outlines, so the wordmark never depends on a font being installed."""
    glyphs, cmap, k = font.getGlyphSet(), font.getBestCmap(), size / font["head"].unitsPerEm
    out = []
    for char in text:
        pen = SVGPathPen(glyphs, ntos=lambda n: f"{n:.0f}")
        glyphs[cmap[ord(char)]].draw(pen)
        out.append(f'<path transform="translate({x:.3f} {baseline}) scale({k:.6f} {-k:.6f})" d="{pen.getCommands()}"/>')
        x += (glyphs[cmap[ord(char)]].width - 25) * k
    return f'<g fill="{color}">{"".join(out)}</g>', x


SMALL = tile(radius=7, scale=1.08)  # fills more of the tile, for browser tabs
# 16 px gets its own drawing, thinner and with a deeper dip, so it still reads as an M.
TINY = (f'<rect width="16" height="16" rx="4" fill="{LIME}"/><path d="M2.7 12.8V3.4L5.8 9.8L8 5.6L10.2 9.8L13.3 3.4V12.8" fill="none" '
        f'stroke="{INK}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>')
FULL = tile(radius=0, scale=0.86)  # square to the edges: phones and profile pictures round it themselves
FILES = {"mark.svg": svg(tile()), "mark-square.svg": svg(FULL),
         "mark-white.svg": svg(m("#ffffff")), "mark-black.svg": svg(m(INK))}
for name, color in (("wordmark-on-dark.svg", "#ffffff"), ("wordmark-on-light.svg", INK)):
    text, end = words("movieswrapped", color, 39, 21.6, 21)
    FILES[name] = svg(tile() + text, end + 0.5, 30)
for name, body in FILES.items():
    (BRAND / name).write_text(body, encoding="utf-8")
(PUBLIC / "icon.svg").write_text(svg(SMALL), encoding="utf-8")

FACE = "".join(
    f'@font-face{{font-family:F;font-weight:300 900;font-style:{s};src:url(file://{ROOT}/frontend/src/app/fonts/Figtree-latin{x}.woff2)}}'
    for s, x in (("normal", ""), ("italic", "-italic")))
ART = f"""<style>{FACE}*{{margin:0;box-sizing:border-box}}body{{width:W;height:H;background:{INK};color:#fff;font-family:F;overflow:hidden;position:relative}}
i{{position:absolute;border-radius:50%}}.a{{background:radial-gradient(circle at 38% 18%,#ffb04a 0,#ff6a1c 26%,#e0338f 48%,#6a2cf0 70%,#1a0b45 100%)}}
.b{{background:radial-gradient(circle at 34% 20%,#ff5fd0 0,#c026d3 30%,#6d28ff 58%,#160a3a 100%)}}
h1{{position:absolute;font-weight:900;font-style:italic;letter-spacing:-.035em;line-height:.9;text-transform:uppercase;transform:rotate(-5deg);transform-origin:0 100%}}h1 b{{color:{LIME};font-size:1.45em;letter-spacing:-.06em;line-height:.86}}
.w{{position:absolute}}.w svg{{display:block;height:100%}}</style>"""
WORD = FILES["wordmark-on-dark.svg"]
WIDE = ART.replace("W;", "1200px;").replace("H;", "630px;") + f"""<i class="a" style="width:640px;height:640px;left:690px;top:70px"></i><i class="b" style="width:330px;height:330px;left:1000px;top:-120px"></i>
<div class="w" style="left:70px;top:60px;height:64px">{WORD}</div><h1 style="left:72px;bottom:64px;font-size:112px">Letterboxd<br>Wrapped<br><b>2026</b></h1><p style="position:absolute;right:56px;bottom:48px;font-size:34px;font-weight:800">Free and fan-made</p>"""
SQUARE = ART.replace("W;", "1080px;").replace("H;", "1080px;") + f"""<i class="a" style="width:760px;height:760px;left:470px;top:150px"></i><i class="b" style="width:420px;height:420px;left:-150px;top:760px"></i>
<div class="w" style="left:80px;top:80px;height:84px">{WORD}</div><h1 style="left:84px;bottom:110px;font-size:170px">Movies<br>Wrapped<br><b>2026</b></h1>"""

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROME"), args=["--no-sandbox", "--allow-file-access-from-files"])

    def render(html, w, h):
        page = browser.new_page(viewport={"width": w, "height": h})
        sheet = Path("/tmp/mw-logo.html"); sheet.write_text("<!doctype html><meta charset=utf-8>" + html, encoding="utf-8")
        page.goto(sheet.as_uri()); page.evaluate("document.fonts.ready"); page.wait_for_timeout(250)
        shot = Image.open(io.BytesIO(page.screenshot(omit_background=True))).convert("RGBA"); page.close()
        return shot

    def icon(body, size, grid=30):
        # Drawn at 8x and scaled down once, for clean edges at tiny sizes.
        big = max(size * 8, 512) if size <= 64 else size
        page = f'<style>*{{margin:0}}svg{{display:block;width:{big}px;height:{big}px}}</style>' + svg(body, grid, grid)
        return render(page, big, big).resize((size, size), Image.LANCZOS)

    small = {16: icon(TINY, 16, 16), 32: icon(SMALL, 32), 48: icon(SMALL, 48)}
    for n, image in small.items():
        image.save(PUBLIC / f"assets/favicon-{n}x{n}.png")
    small[48].save(PUBLIC / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)], append_images=[small[16], small[32]])
    for n in (192, 512):
        icon(tile(), n).save(PUBLIC / f"assets/favicon-{n}x{n}.png")
    for name in ("favicon-180x180.png", "apple-touch-icon.png"):
        icon(FULL, 180).convert("RGB").save(PUBLIC / "assets" / name)
    icon(FULL, 1080).convert("RGB").save(BRAND / "profile-picture-1080.png")
    render(WIDE, 1200, 630).convert("RGB").save(PUBLIC / "assets/og-image-1200x630.png")
    render(SQUARE, 1080, 1080).convert("RGB").save(PUBLIC / "assets/og-share-logo-dark.png")
    browser.close()
