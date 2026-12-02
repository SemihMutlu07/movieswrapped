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
FONT = Path("/usr/share/fonts/truetype/macos/Inter-Regular.ttf")
FONT_BOLD = Path("/usr/share/fonts/truetype/macos/Inter-Bold.ttf")
BG = (20, 24, 28)
GREEN = (0, 224, 84)
MUTED = (176, 184, 192)
WHITE = (255, 255, 255)


def card(username: str, stats: dict) -> Image.Image:
    image = Image.new("RGB", (1200, 630), BG)
    draw = ImageDraw.Draw(image)
    regular = ImageFont.truetype(str(FONT), 36)
    small = ImageFont.truetype(str(FONT), 32)
    bold = ImageFont.truetype(str(FONT_BOLD), 148)
    draw.text((72, 64), "MOVIES WRAPPED  ·  2026", font=regular, fill=GREEN)
    count = int(stats.get("entry_count") or 0)
    draw.text((72, 150), str(count), font=bold, fill=WHITE)
    films = "film" if count == 1 else "films"
    draw.text((72, 330), f"@{username}  ·  {count} {films}", font=regular, fill=WHITE)
    if count == 0:
        line = "No 2026 diary entries in the prepared diary"
    else:
        parts = []
        if stats.get("first_watch") and stats.get("last_watch"):
            parts.append(f"{stats['first_watch']} to {stats['last_watch']}")
        if stats.get("average_rating") is not None:
            parts.append(f"Average {stats['average_rating']}")
        if stats.get("busiest_month"):
            parts.append(f"Busiest {stats['busiest_month']}")
        line = "   ·   ".join(parts)
    draw.text((72, 400), line, font=small, fill=MUTED)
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
