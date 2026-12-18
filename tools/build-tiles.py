"""Builds Barrowtakers' real tilesets from the M6 art packs (issue #75).

Reads tiles from the packs in art-source/ (see CREDITS.md for where each
comes from), recolours them to the muted downland palette of
docs/art-and-audio.md, and writes:

  art-source/bt-tiles.png              the shared town, Downs and barrow sheet
  art-source/bt-tiles-<accent>.png     one per barrow, its accent on the
                                       barrow tiles (same 32 slots)

The 32 slots keep the order of the placeholder sheet, so maps need no
repainting. Run with: python3 tools/build-tiles.py
The import commands are in tools/README.md.

Packs it expects (download each into art-source/, see tools/README.md):
  art-source/lpc-base/   LPC base assets (CC-BY-SA 3.0 / GPL 3.0)
  art-source/dcss/       Dungeon Crawl 32x32 tiles, Oct 5 2010 (CC0)
"""
import math
import os
import random
from PIL import Image, ImageDraw, ImageFilter

T = 32
ROOT = os.path.join(os.path.dirname(__file__), "..", "art-source")


def src(path):
    return Image.open(os.path.join(ROOT, path)).convert("RGBA")


def lpc(name, cx, cy):
    """One 32 px cell of an LPC base-assets sheet."""
    return src(f"lpc-base/{name}.png").crop((cx * T, cy * T, cx * T + T, cy * T + T))


def dc(path):
    """A Dungeon Crawl tile (one 32 px file)."""
    return src(f"dcss/{path}.png").crop((0, 0, T, T))


def rgb(h):
    return tuple(int(h[i : i + 2], 16) for i in (1, 3, 5))


def tint(img, dark, light, keep=0.2, contrast=1.0):
    """Maps each pixel's brightness onto a dark..light ramp, keeping a little
    of its own colour: everything lands in the palette."""
    d, l = rgb(dark), rgb(light)
    out = img.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            v = (0.3 * r + 0.59 * g + 0.11 * b) / 255
            v = max(0.0, min(1.0, 0.5 + (v - 0.5) * contrast))
            ramp = [d[i] + (l[i] - d[i]) * v for i in range(3)]
            px[x, y] = tuple(int(ramp[i] * (1 - keep) + (r, g, b)[i] * keep) for i in range(3)) + (a,)
    return out


def over(base, top, dx=0, dy=0):
    out = base.copy()
    out.alpha_composite(top, (dx, dy))
    return out


def mix(img, colour, f):
    """Pulls an image towards one colour (the barrow accents)."""
    c = rgb(colour)
    out = img.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            px[x, y] = (int(r + (c[0] - r) * f), int(g + (c[1] - g) * f), int(b + (c[2] - b) * f), a)
    return out


def layer():
    return Image.new("RGBA", (T, T), (0, 0, 0, 0))


# --- the palette (docs/art-and-audio.md, Style) -------------------------
CHALK = ("#9c9784", "#ece6d2")
GRASS = ("#3e5a2c", "#93b066")
SCRUB = ("#34502a", "#7a9550")
MARSH = ("#3d4630", "#8a9468")
EARTH = ("#2a2018", "#7a634a")
STONE = ("#3a3833", "#8f8a7e")
BONE = ("#6f6a5e", "#ddd6c2")
TIMBER = ("#2e2318", "#8a6a48")
THATCH = ("#3a3226", "#8c7a58")
SEA = ("#22323c", "#6e8a96")
ASH = ("#4a4642", "#a8a29a")
CHAR = ("#1e1b1a", "#5e5650")
SILVER = ("#4e545c", "#c6ccd2")


# --- small in-project drawings over the pack tiles -----------------------
def salt_ring(base):
    t = layer()
    d = ImageDraw.Draw(t)
    d.ellipse([3, 3, 28, 28], outline=(240, 238, 228, 255), width=2)
    rnd = random.Random(4)
    for _ in range(40):  # scattered grains along the ring
        a = rnd.random() * math.tau
        r = 12.5 + rnd.uniform(-2.2, 2.2)
        x, y = 16 + r * math.cos(a), 16 + r * math.sin(a)
        t.putpixel((int(x), int(y)), (250, 250, 244, 255))
    return over(base, t)


def grave(base):
    t = layer()
    d = ImageDraw.Draw(t)
    d.rectangle([7, 4, 24, 28], fill=(80, 76, 68, 255))  # shadow
    d.rectangle([8, 3, 23, 27], fill=(168, 162, 146, 255), outline=(96, 92, 82, 255))
    d.line([15, 7, 15, 22], fill=(110, 104, 92, 255))  # incised cross
    d.line([11, 11, 19, 11], fill=(110, 104, 92, 255))
    d.line([9, 26, 22, 26], fill=(130, 124, 110, 255))
    slab = tint(t, *BONE, keep=0.1)
    tex = tint(dc("dc-dngn/floor/rect_gray1"), *BONE, keep=0)
    m = Image.new("L", (T, T), 0)
    ImageDraw.Draw(m).rectangle([9, 4, 22, 25], fill=70)  # a little stone grain
    slab.paste(tex, (0, 0), m)
    return over(base, slab)


def coffin(base):
    t = layer()
    d = ImageDraw.Draw(t)
    pts = [(12, 2), (20, 2), (25, 9), (22, 29), (10, 29), (7, 9)]
    d.polygon([(x + 1, y + 1) for x, y in pts], fill=(20, 16, 12, 200))
    d.polygon(pts, fill=(78, 60, 44, 255), outline=(36, 28, 20, 255))
    d.line([16, 6, 16, 24], fill=(52, 40, 30, 255))
    d.line([11, 11, 21, 11], fill=(52, 40, 30, 255))
    return over(base, tint(t, *TIMBER, keep=0.3))


def mound(grass):
    """Barrow mounds cover many tiles: a raised, paler turf that tiles."""
    return tufts(tint(grass, "#4a6630", "#9cb46c", keep=0.55, contrast=1.3), seed=18)


def mouth(grass):
    arch = tint(dc("dc-dngn/gateways/dngn_stone_arch"), *STONE, keep=0.1)
    hole = layer()
    ImageDraw.Draw(hole).rectangle([7, 8, 24, 31], fill=(18, 15, 12, 255))
    return over(over(mound(grass), hole), arch)


def market_cross(cobbles):
    t = layer()
    d = ImageDraw.Draw(t)
    d.rectangle([7, 22, 24, 29], fill=(120, 116, 104, 255), outline=(70, 66, 58, 255))  # plinth
    d.rectangle([14, 3, 17, 23], fill=(176, 170, 152, 255), outline=(84, 80, 70, 255))  # shaft
    d.rectangle([9, 7, 22, 10], fill=(176, 170, 152, 255), outline=(84, 80, 70, 255))  # arms
    d.line([16, 4, 16, 22], fill=(206, 200, 184, 255))
    return over(cobbles, tint(t, *BONE, keep=0.2))


def counter(floor):
    t = layer()
    d = ImageDraw.Draw(t)
    d.rectangle([0, 6, 31, 26], fill=(100, 74, 48, 255), outline=(50, 36, 24, 255))
    for y in (11, 16, 21):
        d.line([1, y, 30, y], fill=(80, 58, 38, 255))
    d.line([1, 7, 30, 7], fill=(150, 118, 82, 255))
    return over(floor, tint(t, *TIMBER, keep=0.3))


def bars(floor):
    t = layer()
    d = ImageDraw.Draw(t)
    d.line([0, 5, 31, 5], fill=(60, 56, 54, 255), width=2)
    d.line([0, 27, 31, 27], fill=(60, 56, 54, 255), width=2)
    for x in range(3, 32, 6):
        d.line([x, 4, x, 28], fill=(70, 66, 62, 255), width=2)
        d.line([x, 4, x, 28], fill=(120, 112, 104, 255), width=1)
    return over(floor, t)


def hearth(floor):
    t = layer()
    d = ImageDraw.Draw(t)
    d.ellipse([3, 5, 28, 28], fill=(60, 52, 46, 255), outline=(100, 92, 84, 255), width=2)
    d.ellipse([8, 10, 23, 23], fill=(34, 24, 20, 255))
    rnd = random.Random(29)
    for _ in range(14):
        x, y = rnd.randint(10, 21), rnd.randint(12, 21)
        d.point((x, y), fill=(200, 90 + rnd.randint(0, 60), 40, 255))
    return over(floor, t)


def straw(floor):
    t = layer()
    d = ImageDraw.Draw(t)
    rnd = random.Random(26)
    for _ in range(70):
        x, y = rnd.randint(0, 31), rnd.randint(0, 31)
        a = rnd.uniform(-0.6, 0.6)
        L = rnd.randint(4, 8)
        c = (150 + rnd.randint(0, 40), 128 + rnd.randint(0, 30), 70, 255)
        d.line([x, y, x + L * math.cos(a), y + L * math.sin(a)], fill=c)
    return over(floor, t)


def rubble(floor):
    rock = src("lpc-base/rock.png")
    out = floor.copy()
    for (cx, dx, dy, s) in ((0, -4, 4, 20), (1, 12, -2, 22), (0, 10, 14, 18), (1, -2, 16, 16)):
        r = rock.crop((cx * T, 0, cx * T + T, T)).resize((s, s), Image.NEAREST)
        out.alpha_composite(tint(r, *EARTH, keep=0.15, contrast=1.3), (max(0, dx + 6), max(0, dy + 4)))
    return out


def tufts(grass, seed=7):
    """Gorse and tussock drawn over the Downs grass."""
    t = layer()
    d = ImageDraw.Draw(t)
    rnd = random.Random(seed)
    for cx, cy in ((8, 10), (22, 8), (15, 22), (26, 24), (5, 26)):
        for _ in range(9):
            a = rnd.uniform(-2.4, -0.7)
            L = rnd.randint(3, 6)
            g = rnd.randint(0, 25)
            d.line([cx, cy, cx + L * math.cos(a), cy + L * math.sin(a)], fill=(52 + g, 74 + g, 36, 255))
        if rnd.random() < 0.6:
            d.point((cx + rnd.randint(-2, 2), cy - rnd.randint(2, 4)), fill=(196, 170, 70, 255))  # gorse flower
    return over(grass, t)


def speckle(img, seed):
    out = img.copy()
    rnd = random.Random(seed)
    for _ in range(90):
        x, y = rnd.randint(0, 31), rnd.randint(0, 31)
        v = rnd.choice((70, 90, 150, 165))
        out.putpixel((x, y), (v, v - 4, v - 8, 255))
    return out


def dais(floor):
    t = layer()
    d = ImageDraw.Draw(t)
    d.rectangle([1, 1, 30, 30], fill=(120, 100, 70, 255), outline=(60, 48, 32, 255))
    d.rectangle([5, 5, 26, 26], outline=(150, 128, 90, 255))
    d.line([2, 2, 29, 2], fill=(160, 140, 104, 255))
    out = over(floor, t)
    m = Image.new("L", (T, T), 60)
    out.paste(floor, (0, 0), m)
    return out


def cracks(img, seed):
    t = layer()
    d = ImageDraw.Draw(t)
    rnd = random.Random(seed)
    for _ in range(3):
        x, y = rnd.randint(2, 29), rnd.randint(2, 29)
        for _ in range(4):
            nx, ny = x + rnd.randint(-5, 5), y + rnd.randint(-5, 5)
            d.line([x, y, nx, ny], fill=(20, 18, 16, 180))
            x, y = nx, ny
    return over(img, t)


def build():
    grass = tint(lpc("grass", 1, 5), *GRASS, keep=0.15, contrast=1.6)
    cobbles = tint(dc("dc-dngn/floor/pebble_brown0"), *STONE, keep=0.1, contrast=0.9)
    chapel = tint(lpc("castlefloors_outside", 1, 1), *BONE, keep=0.1)
    earth_wall = tint(dc("dc-dngn/wall/lair0"), *EARTH, keep=0.05, contrast=1.1)
    barrow_floor = tint(dc("dc-dngn/floor/rect_gray1"), *STONE, keep=0.0, contrast=1.1)
    planks = tint(lpc("castlefloors", 1, 6), *TIMBER, keep=0.2)
    tiles = [
        ("cobbles", cobbles),
        ("timber_wall", tint(lpc("dungeon", 1, 1), *TIMBER, keep=0.2)),
        ("roof", tint(lpc("house", 1, 5), *THATCH, keep=0.15)),
        ("chapel_floor", chapel),
        ("salt_circle", salt_ring(chapel)),
        ("chalk_road", tint(lpc("dirt", 1, 5), *CHALK, keep=0.1)),
        ("downs_grass", grass),
        ("scrub", tufts(grass)),
        ("earth_wall", earth_wall),
        ("barrow_floor", barrow_floor),
        ("grave_slab", grave(barrow_floor)),
        ("earthfall", rubble(tint(lpc("dirt2", 1, 5), *EARTH, keep=0.1))),
        ("barrow_mouth", mouth(grass)),
        ("market_cross", market_cross(cobbles)),
        ("counter", counter(planks)),
        ("marsh", tint(lpc("brackish", 1, 5), *MARSH, keep=0.2)),
        ("sea_floor", tint(dc("dc-dngn/floor/marble_floor1"), *SEA, keep=0.1)),
        ("throne_dais", dais(barrow_floor)),
        ("mound", mound(grass)),
        ("town_gate", over(cobbles, tint(dc("dc-dngn/gate_open_middle"), *TIMBER, keep=0.2))),
        ("dirt_path", tint(lpc("dirt", 1, 5), "#4e3a26", "#a88a62", keep=0.2)),
        ("stairs_down", over(barrow_floor, tint(dc("dc-dngn/gateways/stone_stairs_down"), *STONE, keep=0))),
        ("stairs_up", over(barrow_floor, tint(dc("dc-dngn/gateways/stone_stairs_up"), *BONE, keep=0))),
        ("water", tint(lpc("water", 1, 5), "#1e2e3a", "#5e7a88", keep=0.15)),
        ("shallows", tint(lpc("water", 1, 5), "#3a5258", "#8aa4a6", keep=0.1)),
        ("kennel_bars", bars(barrow_floor)),
        ("straw", straw(barrow_floor)),
        ("ash", speckle(tint(dc("dc-dngn/floor/grey_dirt3"), *ASH, keep=0, contrast=3), 27)),
        ("charred_floor", cracks(tint(dc("dc-dngn/floor/rect_gray1"), *CHAR, keep=0), 28)),
        ("hearth", hearth(tint(dc("dc-dngn/floor/rect_gray1"), *CHAR, keep=0))),
        ("mirror_floor", tint(dc("dc-dngn/floor/marble_floor3"), *SILVER, keep=0, contrast=0.8)),
        ("coffin", coffin(barrow_floor)),
    ]
    return tiles


# Slots that are inside a barrow and take its accent.
BARROW_SLOTS = {8, 9, 10, 11, 17, 21, 22, 25, 26, 28, 31}
ACCENTS = {
    "brine": ("#4f7a96", 0.22),  # sea blue
    "reed": ("#6f8a3a", 0.2),  # reed green
    "hound": ("#8a4a2a", 0.22),  # rust
    "ash": ("#2a2624", 0.25),  # charcoal (ember from the hearths)
    "twin": ("#b8c0c8", 0.2),  # silver
    "long": ("#14110e", 0.3),  # black, with old gold on the dais below
}


def sheet(tiles, path):
    cols = 8
    img = Image.new("RGBA", (cols * T, ((len(tiles) + cols - 1) // cols) * T))
    for i, (_, t) in enumerate(tiles):
        img.paste(t, ((i % cols) * T, (i // cols) * T))
    img.save(path)
    print("wrote", os.path.relpath(path))


def main():
    tiles = build()
    sheet(tiles, os.path.join(ROOT, "bt-tiles.png"))
    for name, (colour, f) in ACCENTS.items():
        acc = []
        for i, (n, t) in enumerate(tiles):
            if i in BARROW_SLOTS:
                t = mix(t, colour, f)
                if name == "long" and n == "throne_dais":
                    t = mix(t, "#b08a3a", 0.35)
            acc.append((n, t))
        sheet(acc, os.path.join(ROOT, f"bt-tiles-{name}.png"))


if __name__ == "__main__":
    main()
