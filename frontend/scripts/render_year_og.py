"""Draw one share card per prepared 2026 diary.

Run from frontend/: python3 scripts/render_year_og.py
Requires Pillow. The cards land in public/year-og and are what /u/<username> points at.
"""

from __future__ import annotations

import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
STORE = ROOT.parent / "backend" / "data" / "year_wrapped" / "2026"
OUT = ROOT / "public" / "year-og"
SANS = Path("/usr/share/fonts/truetype/macos/Inter-Bold.ttf")
SANS_REG = Path("/usr/share/fonts/truetype/macos/Inter-Regular.ttf")
SERIF = Path("/usr/share/fonts/truetype/noto/NotoSerifDisplay-BoldItalic.ttf")
BG = (13, 13, 13)
ORANGE = (255, 128, 0)
GREEN = (0, 224, 84)
MUTED = (163, 163, 163)
WHITE = (255, 255, 255)


def rounded(draw: ImageDraw.ImageDraw, box: tuple[int, int, int, int], fill: tuple[int, int, int]) -> None:
    draw.rounded_rectangle(box, radius=28, fill=fill)


def card(username: str, stats: dict) -> Image.Image:
    image = Image.new("RGB", (1200, 630), BG)
    draw = ImageDraw.Draw(image)
    draw.rectangle((0, 0, 1200, 14), fill=ORANGE)
    kicker = ImageFont.truetype(str(SANS), 28)
    serif = ImageFont.truetype(str(SERIF), 168)
    body = ImageFont.truetype(str(SANS), 36)
    small = ImageFont.truetype(str(SANS_REG), 28)
    label = ImageFont.truetype(str(SANS), 22)
    draw.text((72, 48), "2026  ·  A YEAR IN FILM", font=kicker, fill=MUTED)
    count = int(stats.get("entry_count") or 0)
    draw.text((72, 96), str(count), font=serif, fill=WHITE)
    films = "film" if count == 1 else "films"
    draw.text((72, 290), f"@{username}", font=body, fill=WHITE)
    draw.text((72, 340), f"{count} {films}", font=small, fill=MUTED)
    rounded(draw, (72, 430, 520, 560), (0, 0, 0))
    rounded(draw, (548, 430, 1128, 560), (0, 0, 0))
    draw.text((96, 448), "AVERAGE", font=label, fill=MUTED)
    draw.text((572, 448), "BUSIEST MONTH", font=label, fill=MUTED)
    average = "—" if stats.get("average_rating") is None else str(stats["average_rating"])
    busiest = stats.get("busiest_month") or "—"
    value = ImageFont.truetype(str(SANS), 42)
    draw.text((96, 484), average, font=value, fill=GREEN)
    draw.text((572, 484), busiest, font=value, fill=ORANGE)
    return image


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    index = json.loads((STORE / "index.json").read_text(encoding="utf-8"))
    names = [index.get("seed"), *(index.get("followers") or [])]
    written = 0
    for name in dict.fromkeys(name for name in names if name):
        payload = json.loads((STORE / f"{name}.json").read_text(encoding="utf-8"))
        card(name, payload.get("stats") or {}).save(OUT / f"{name}.png", "PNG", optimize=True)
        written += 1
    print(f"wrote {written} cards to {OUT}")


if __name__ == "__main__":
    main()
