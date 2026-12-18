"""Draws Barrowtakers' own placeholder tiles (M1-M5; M6 replaces them).

Writes art-source/bt-tiles.png; import it with
  npx flagstone art tileset art-source/bt-tiles.png --name bt-tiles ...
(the exact command is in tools/README.md). Run with: python3 tools/make-placeholder-art.py
"""
import os
from PIL import Image, ImageDraw

T = 32
# index: (name, base colour, pattern)
TILES = [
    ("cobbles", "#8a8378", "cobbles"),
    ("timber_wall", "#5b4632", "planks"),
    ("roof", "#7a3b2e", "rows"),
    ("chapel_floor", "#d9d4c3", "flags"),
    ("salt_circle", "#d9d4c3", "circle"),
    ("chalk_road", "#e6e1cf", "speckle"),
    ("downs_grass", "#6f8f4e", "grass"),
    ("scrub", "#5a7a3c", "tufts"),
    ("earth_wall", "#4a3a2a", "earth"),
    ("barrow_floor", "#6e6a62", "flags"),
    ("grave_slab", "#9a958a", "grave"),
    ("earthfall", "#5e4b36", "rubble"),
    ("barrow_mouth", "#1d1a17", "arch"),
    ("market_cross", "#8a8378", "cross"),
    ("counter", "#7a5a3a", "planks"),
    ("marsh", "#5f6b45", "marsh"),
    ("sea_floor", "#4f6a78", "flags"),
    ("throne_dais", "#6b5a3a", "dais"),
    ("mound", "#7d8f55", "mound"),
    ("town_gate", "#a08050", "gate"),
    ("dirt_path", "#8b6f4a", "speckle"),
    ("stairs_down", "#3a3530", "stairs"),
    ("stairs_up", "#a8a296", "stairs"),
    ("water", "#3a5a7a", "waves"),
]


def shade(hex_colour, f):
    r, g, b = (int(hex_colour[i : i + 2], 16) for i in (1, 3, 5))
    return tuple(max(0, min(255, int(c * f))) for c in (r, g, b))


def draw(d, x0, y0, base, pattern, i):
    d.rectangle([x0, y0, x0 + T - 1, y0 + T - 1], fill=base)
    dark, light = shade(base, 0.75), shade(base, 1.2)
    if pattern == "cobbles":
        for y in range(0, T, 8):
            off = 4 if (y // 8) % 2 else 0
            for x in range(-off, T, 8):
                d.rectangle([x0 + max(0, x) + 1, y0 + y + 1, x0 + min(T - 1, x + 6), y0 + y + 6], outline=dark)
    elif pattern == "planks":
        for x in range(0, T, 8):
            d.line([x0 + x, y0, x0 + x, y0 + T - 1], fill=dark)
    elif pattern == "rows":
        for y in range(0, T, 6):
            d.line([x0, y0 + y, x0 + T - 1, y0 + y], fill=dark)
    elif pattern == "flags":
        d.rectangle([x0, y0, x0 + 15, y0 + 15], outline=dark)
        d.rectangle([x0 + 16, y0 + 16, x0 + 31, y0 + 31], outline=dark)
        d.rectangle([x0 + 16, y0, x0 + 31, y0 + 15], outline=dark)
        d.rectangle([x0, y0 + 16, x0 + 15, y0 + 31], outline=dark)
    elif pattern == "circle":
        d.ellipse([x0 + 3, y0 + 3, x0 + 28, y0 + 28], outline="#ffffff", width=3)
        d.ellipse([x0 + 12, y0 + 12, x0 + 19, y0 + 19], fill="#ffffff")
    elif pattern in ("speckle", "grass", "tufts", "earth", "marsh"):
        step = {"speckle": 5, "grass": 6, "tufts": 4, "earth": 5, "marsh": 4}[pattern]
        for k in range(0, T * T, 37 + i):
            x, y = (k * 7) % T, (k * 13 // T) % T
            if (x + y) % step == 0:
                d.point([x0 + x, y0 + y], fill=dark if (x % 2) else light)
        if pattern == "tufts":
            for x, y in ((6, 10), (20, 6), (14, 22), (26, 24)):
                d.line([x0 + x, y0 + y, x0 + x - 2, y0 + y - 5], fill=dark)
                d.line([x0 + x, y0 + y, x0 + x + 2, y0 + y - 5], fill=dark)
        if pattern == "marsh":
            for y in (8, 20):
                d.line([x0 + 4, y0 + y, x0 + 14, y0 + y], fill="#3a5a6a")
                d.line([x0 + 18, y0 + y + 4, x0 + 28, y0 + y + 4], fill="#3a5a6a")
    elif pattern == "grave":
        d.rounded_rectangle([x0 + 8, y0 + 3, x0 + 23, y0 + 29], radius=5, fill=light, outline=dark)
        d.line([x0 + 15, y0 + 8, x0 + 15, y0 + 22], fill=dark, width=2)
        d.line([x0 + 11, y0 + 12, x0 + 20, y0 + 12], fill=dark, width=2)
    elif pattern == "rubble":
        for x, y, r in ((6, 8, 5), (20, 6, 6), (12, 20, 7), (26, 22, 5)):
            d.ellipse([x0 + x - r, y0 + y - r, x0 + x + r, y0 + y + r], fill=light, outline=dark)
    elif pattern == "arch":
        d.rectangle([x0, y0, x0 + T - 1, y0 + 6], fill="#6e6a62")
        d.rectangle([x0, y0, x0 + 5, y0 + T - 1], fill="#6e6a62")
        d.rectangle([x0 + 26, y0, x0 + T - 1, y0 + T - 1], fill="#6e6a62")
    elif pattern == "cross":
        d.rectangle([x0 + 13, y0 + 2, x0 + 18, y0 + 29], fill="#c9c3b3", outline="#4a4540")
        d.rectangle([x0 + 6, y0 + 8, x0 + 25, y0 + 13], fill="#c9c3b3", outline="#4a4540")
    elif pattern == "dais":
        d.rectangle([x0 + 2, y0 + 2, x0 + 29, y0 + 29], outline="#c9a54a", width=2)
    elif pattern == "mound":
        d.arc([x0 - 4, y0 + 4, x0 + 35, y0 + 44], 180, 360, fill=dark, width=3)
    elif pattern == "gate":
        for x in range(2, T, 6):
            d.line([x0 + x, y0, x0 + x, y0 + T - 1], fill=dark, width=2)
    elif pattern == "stairs":
        for y in range(2, T, 6):
            d.line([x0 + 2, y0 + y, x0 + 29, y0 + y], fill=light if base < "#8" else dark, width=2)
    elif pattern == "waves":
        for y in range(4, T, 8):
            d.arc([x0 + 2, y0 + y, x0 + 14, y0 + y + 6], 200, 340, fill=light)
            d.arc([x0 + 16, y0 + y + 3, x0 + 28, y0 + y + 9], 200, 340, fill=light)


def main():
    cols = 8
    rows = (len(TILES) + cols - 1) // cols
    img = Image.new("RGBA", (cols * T, rows * T), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    for i, (_name, base, pattern) in enumerate(TILES):
        draw(d, (i % cols) * T, (i // cols) * T, base, pattern, i)
    os.makedirs("art-source", exist_ok=True)
    img.save("art-source/bt-tiles.png")
    for i, (name, *_rest) in enumerate(TILES):
        print(i, name)


if __name__ == "__main__":
    main()
