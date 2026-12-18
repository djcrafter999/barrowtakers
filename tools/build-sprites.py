"""Builds Barrowtakers' character, creature and object sprites (M6, issue #76).

People, wights, guardians, kings and the Claimant are put together from
layers of the Universal LPC Spritesheet Character Generator (64 x 64
frames, four directions: walk, slash as the attack, hurt as the death and,
played backwards, the rise). Small creatures and objects come from the LPC
base assets and the Dungeon Crawl tiles. Everything is recoloured to the
palette of docs/art-and-audio.md.

  python3 tools/build-sprites.py                 writes art-source/sprites/<name>.png
                                                 and art-source/sprites/credits.csv
  python3 tools/build-sprites.py --need <index>  prints the generator files it needs,
                                                 given a list of the repository's files

Packs it reads (see tools/README.md):
  art-source/lpc-gen/   spritesheets/ and CREDITS.csv of the generator
  art-source/lpc-base/  LPC base assets (snake, bat, rock)
  art-source/dcss/      Dungeon Crawl 32x32 tiles, Oct 5 2010
"""
import csv
import math
import os
import random
import sys
from PIL import Image, ImageDraw, ImageEnhance

ROOT = os.path.join(os.path.dirname(__file__), "..", "art-source")
GEN = os.path.join(ROOT, "lpc-gen")
OUT = os.path.join(ROOT, "sprites")
F = 64  # LPC frame size
ANIMS = ("walk", "slash", "hurt")
COLS = 9  # walk has 9 frames; slash 6, hurt 6

# --- recipes ----------------------------------------------------------------
# A layer: (generator folder under spritesheets/, colour variant or None, tint or None)
# A tint: (dark, light, keep): the layer's brightness onto that ramp.

SKIN = None
M, FM = "body/bodies/male", "body/bodies/female"
SK, ZB = "body/bodies/skeleton", "body/bodies/zombie"
HEAD_M, HEAD_F = "head/heads/human/male", "head/heads/human/female"
HEAD_SK, HEAD_ZB = "head/heads/skeleton/adult", "head/heads/zombie/adult"

WOOL = ("#3a3228", "#9a8a6a", 0.25)
OLIVE = ("#2e3222", "#7e8a5a", 0.25)
SLATE = ("#2a2e34", "#7a8490", 0.2)
SALT = ("#8a8a84", "#f0eee4", 0.15)
UMBER = ("#2a1e14", "#8a6a44", 0.3)
RUST = ("#2e1a12", "#a05a32", 0.25)
IRON = ("#26282c", "#9aa0a8", 0.15)
BONE = ("#5a5a4a", "#e0dcc4", 0.2)
GOLD = ("#4a3612", "#d0a850", 0.3)
BLACK = ("#0e0c0c", "#4a4440", 0.1)
ASH = ("#1e1c1a", "#8a847c", 0.1)

CAPE_BG, CAPE_FG = "cape/tattered/bg", "cape/tattered/fg"


def human(body, head, *layers):
    return [(body, None, None), (head, None, None), *layers]


RECIPES = {
    # The three callings and the taker who has none yet.
    "character": human(M, HEAD_M, ("legs/pants/male", None, UMBER), ("torso/clothes/longsleeve/longsleeve/male", None, WOOL),
                       ("feet/shoes/basic/male", None, UMBER), ("hair/plain/adult", None, UMBER)),
    "taker_spade": [("tools/shovel/bg", None, IRON)] + human(M, HEAD_M, ("legs/pants/male", None, UMBER),
                       ("torso/armour/leather/male", None, UMBER), ("feet/boots/basic/male", None, UMBER),
                       ("hair/messy1/adult", None, WOOL), ("tools/shovel/fg", None, IRON)),
    "taker_bell": human(M, HEAD_M, ("legs/skirts/plain/male", None, SALT), ("torso/clothes/longsleeve/longsleeve/male", None, SALT),
                        ("feet/shoes/basic/male", None, UMBER), ("torso/waist/belt_leather/male", None, UMBER),
                        ("hat/cloth/hood/adult", None, SLATE)),
    "taker_sling": human(M, HEAD_M, ("legs/pants/male", None, OLIVE), ("torso/clothes/longsleeve/longsleeve/male", None, OLIVE),
                         ("torso/armour/leather/male", None, UMBER), ("feet/boots/basic/male", None, UMBER),
                         ("torso/waist/belt_leather/male", None, UMBER), ("hat/cloth/bandana/adult", None, RUST)),
    # Marrowby.
    "amis": human(M, HEAD_M, ("legs/skirts/plain/male", None, UMBER), ("torso/clothes/longsleeve/longsleeve/male", None, UMBER),
                  ("torso/waist/belt_leather/male", None, WOOL), ("hair/balding/adult", None, WOOL)),
    "cray": human(M, HEAD_M, ("legs/pants/male", None, UMBER), ("torso/clothes/sleeveless/sleeveless/male", None, WOOL),
                  ("torso/aprons/apron/male", "brown", UMBER), ("feet/boots/basic/male", None, UMBER),
                  ("hair/buzzcut/adult", None, BLACK), ("beards/beard/basic", None, BLACK), ("tools/hammer/male", None, IRON)),
    "gessop": human(FM, "head/heads/human/female_elderly", ("legs/skirts/plain/thin", None, OLIVE),
                    ("torso/clothes/blouse_longsleeve/female", None, WOOL), ("hair/bangs_bun/adult", None, SALT)),
    "hessel": human(FM, "head/heads/human/female_elderly", ("torso/clothes/robe/female", "white", SALT),
                    ("hat/cloth/hood/adult", None, SALT)),
    "pell": human(M, "head/heads/human/male_elderly", ("legs/pants/male", None, WOOL),
                  ("torso/clothes/longsleeve/longsleeve/male", None, OLIVE), ("feet/boots/basic/male", None, UMBER),
                  ("hair/balding/adult", None, SALT), ("beards/beard/winter/male", None, SALT)),
    "quennell": human(M, "head/heads/human/male_gaunt", ("legs/pants/male", None, SLATE),
                      ("torso/jacket/frock/male", "black", SLATE), ("feet/shoes/basic/male", None, BLACK),
                      ("hair/parted/adult", None, WOOL)),
    "reeve": human(M, "head/heads/human/male_plump", ("legs/pants/male", None, UMBER),
                   ("torso/jacket/tabard/male", "maroon", RUST), ("feet/boots/basic/male", None, BLACK),
                   ("neck/necklace/chain/male", "gold", GOLD), ("hair/plain/adult", None, BLACK)),
    "tallow": human(M, HEAD_M, ("legs/pants/male", None, SLATE), ("torso/clothes/sleeveless/sleeveless/male", None, WOOL),
                    ("torso/clothes/vest/male", "charcoal", BLACK), ("feet/boots/basic/male", None, UMBER),
                    ("hat/cloth/bandana/adult", None, SLATE)),
    "townsfolk": human(M, HEAD_M, ("legs/pants/male", None, WOOL), ("torso/clothes/longsleeve/longsleeve/male", None, OLIVE),
                       ("feet/shoes/basic/male", None, UMBER), ("hair/messy1/adult", None, UMBER)),
    # Shades.
    "wenna": human(FM, HEAD_F, ("torso/clothes/robe/female", "white", SALT), ("hair/long/adult", None, SALT)),
    "steward_shade": human(M, HEAD_M, ("legs/pants/male", None, BLACK), ("torso/jacket/frock/male", "black", BLACK),
                           ("neck/necklace/chain/male", "gold", GOLD), ("hair/parted/adult", None, BLACK)),
    "twin_shade": human(M, HEAD_M, ("legs/pants/male", None, IRON), ("torso/clothes/longsleeve/longsleeve/male", None, IRON),
                        ("hair/plain/adult", None, IRON)),
    # Wights.
    "wight": [(CAPE_BG, None, UMBER), (SK, None, BONE), (HEAD_SK, None, BONE), (CAPE_FG, None, UMBER)],
    "brine_wight": [(SK, None, BONE), (HEAD_SK, None, BONE), ("legs/skirts/plain/male", None, SLATE)],
    "drowner": [(ZB, None, None), (HEAD_ZB, None, None), ("legs/pants/male", None, SLATE)],
    "hound_wight": [(SK, None, BONE), (HEAD_SK, None, BONE), ("torso/armour/leather/male", None, RUST)],
    "husk": [(ZB, None, None), (HEAD_ZB, None, None), ("legs/pants/male", None, BLACK)],
    "mirror_wight": [(SK, None, IRON), (HEAD_SK, None, IRON)],
    "courtier": [(CAPE_BG, None, BLACK), (ZB, None, None), (HEAD_ZB, None, None),
                 ("torso/jacket/frock/male", "black", BLACK), (CAPE_FG, None, BLACK)],
    # Guardians.
    "guardian": [(SK, None, BONE), (HEAD_SK, None, BONE), ("torso/armour/plate/male", None, IRON),
                 ("hat/helmet/greathelm/male", None, IRON)],
    "hearth_guardian": [(SK, None, BONE), (HEAD_SK, None, BONE), ("torso/armour/plate/male", None, ("#1a1210", "#b0502a", 0.2)),
                        ("hat/helmet/kettle/adult", None, BLACK)],
    "kennel_guardian": [(SK, None, BONE), (HEAD_SK, None, BONE), ("torso/armour/leather/male", None, RUST),
                        ("hat/helmet/barbarian/adult", None, RUST)],
    "reed_guardian": [(SK, None, BONE), (HEAD_SK, None, BONE), ("torso/armour/legion/male", None, OLIVE),
                      ("hat/helmet/nasal/adult", None, OLIVE)],
    "twin_guardian": [(SK, None, BONE), (HEAD_SK, None, BONE), ("torso/armour/plate/male", None, IRON),
                      ("hat/helmet/armet/adult", None, IRON)],
    # Kings: a crown or helm and a cape make them taller in silhouette.
    "king": [(CAPE_BG, None, SLATE), (SK, None, BONE), (HEAD_SK, None, BONE), ("torso/armour/plate/male", None, SLATE),
             (CAPE_FG, None, SLATE), ("hat/formal/crown/adult", None, SALT)],
    "aelfrun": [(FM, None, ("#3a4a3a", "#b8c4a8", 0.1)), (HEAD_F, None, ("#3a4a3a", "#b8c4a8", 0.1)),
                ("torso/clothes/robe/female", "forest_green", OLIVE), ("hair/long/adult", None, OLIVE),
                ("hat/formal/crown/adult", None, GOLD)],
    "cyneward": [(CAPE_BG, None, RUST), (SK, None, BONE), (HEAD_SK, None, BONE), ("torso/armour/leather/male", None, RUST),
                 (CAPE_FG, None, RUST), ("hat/helmet/barbarian_viking/adult", None, RUST)],
    "eadric": [(CAPE_BG, None, ("#120c0a", "#a04020", 0.2)), (ZB, None, ASH),
               (HEAD_ZB, None, ASH), ("torso/armour/plate/male", None, BLACK), (CAPE_FG, None, ("#120c0a", "#a04020", 0.2)),
               ("hat/formal/crown/adult", None, GOLD)],
    "osred": [(CAPE_BG, None, IRON), (SK, None, IRON), (HEAD_SK, None, IRON), ("torso/armour/plate/male", None, IRON),
              (CAPE_FG, None, IRON), ("hat/formal/crown/adult", None, SALT)],
    "oswy": [(CAPE_BG, None, BLACK), (SK, None, IRON), (HEAD_SK, None, IRON), ("torso/armour/plate/male", None, SLATE),
             (CAPE_FG, None, BLACK), ("hat/formal/crown/adult", None, IRON)],
    "saelred": [(CAPE_BG, None, BLACK), (ZB, None, ("#2a2620", "#b0a890", 0.1)), (HEAD_ZB, None, ("#2a2620", "#b0a890", 0.1)),
                ("torso/armour/plate/male", None, BLACK), (CAPE_FG, None, BLACK), ("hat/formal/crown/adult", None, GOLD)],
    # The Claimant: a hooded dark thing in a torn cloak.
    "claimant": [(CAPE_BG, None, BLACK), (SK, None, ("#141214", "#5a5660", 0.0)), (HEAD_SK, None, ("#141214", "#5a5660", 0.0)),
                 (CAPE_FG, None, BLACK), ("hat/cloth/hood/adult", None, BLACK)],
}

# How see-through a figure is (shades).
ALPHA = {"wenna": 0.6, "steward_shade": 0.7, "twin_shade": 0.6, "claimant": 0.9}
# Figures that rise from graves and thrones: they get a `rise` animation.
RISERS = {"wight", "brine_wight", "drowner", "hound_wight", "husk", "mirror_wight", "courtier", "guardian",
          "hearth_guardian", "kennel_guardian", "reed_guardian", "twin_guardian", "king", "aelfrun", "cyneward",
          "eadric", "osred", "oswy", "saelred"}


# --- helpers -----------------------------------------------------------------
def rgb(h):
    return tuple(int(h[i : i + 2], 16) for i in (1, 3, 5))


def tint(img, dark, light, keep):
    d, l = rgb(dark), rgb(light)
    out = img.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            v = (0.3 * r + 0.59 * g + 0.11 * b) / 255
            px[x, y] = tuple(int((d[i] + (l[i] - d[i]) * v) * (1 - keep) + (r, g, b)[i] * keep) for i in range(3)) + (a,)
    return out


def mute(img, f=0.75):
    """The muted downland look: a little less saturation everywhere."""
    a = img.getchannel("A")
    out = ImageEnhance.Color(img.convert("RGB")).enhance(f).convert("RGBA")
    out.putalpha(a)
    return out


def resolve(folder, anim, variant, exists):
    base = f"spritesheets/{folder}"
    for cand in (f"{base}/{anim}.png", f"{base}/{anim}/{variant or 'brown'}.png", f"{base}/{anim}/{variant or 'black'}.png",
                 f"{base}/{anim}/{os.path.basename(folder)}.png"):
        if exists(cand):
            return cand
    if anim != "walk":
        return None  # a layer without this animation is left out of it
    raise SystemExit(f"missing {base}/{anim} ({variant})")


def local_exists(rel):
    return os.path.exists(os.path.join(GEN, rel))


# --- people and the dead --------------------------------------------------------
def figure(name, layers, used):
    rows = []
    for anim in ANIMS:
        sheet = None
        for folder, variant, tone in layers:
            rel = resolve(folder, anim, variant, local_exists)
            if rel is None:
                continue
            used.add(rel)
            img = Image.open(os.path.join(GEN, rel)).convert("RGBA")
            if tone is not None:
                img = tint(img, *tone)
            if sheet is None:
                sheet = Image.new("RGBA", img.size)
            sheet.alpha_composite(img.crop((0, 0) + sheet.size) if img.size != sheet.size else img)
        rows.append(sheet)
    walk, slash, hurt = rows
    out = Image.new("RGBA", (COLS * F, 9 * F))
    out.paste(walk.crop((0, 0, COLS * F, 4 * F)), (0, 0))
    out.paste(slash.crop((0, 0, 6 * F, 4 * F)), (0, 4 * F))
    out.paste(hurt.crop((0, 0, 6 * F, F)), (0, 8 * F))
    out = mute(out)
    if name in ALPHA:
        a = out.getchannel("A").point(lambda v: int(v * ALPHA[name]))
        out.putalpha(a)
    return out


def figure_anims(name):
    # LPC rows: north, west, south, east.
    spec = []
    for r, d in enumerate(("north", "west", "south", "east")):
        spec.append(f"idle_{d}={r * COLS}")
        spec.append(f"walk_{d}={r * COLS + 1}-{r * COLS + 8}@90")
        spec.append(f"attack_{d}={(4 + r) * COLS}-{(4 + r) * COLS + 5}@80")
    spec += [f"idle={2 * COLS}", f"walk={2 * COLS + 1}-{2 * COLS + 8}@90", f"attack={6 * COLS}-{6 * COLS + 5}@80",
             f"death={8 * COLS}-{8 * COLS + 5}@120"]
    if name in RISERS:
        spec.append("rise=" + ",".join(str(8 * COLS + i) for i in range(5, -1, -1)) + "@150")
    if name == "saelred":
        spec.append(f"kneel={8 * COLS + 2},{8 * COLS + 3}@600")
    return ";".join(spec)


# --- creatures and objects (32 x 32) ------------------------------------------------
def dc(path):
    return Image.open(os.path.join(ROOT, "dcss", path + ".png")).convert("RGBA").crop((0, 0, 32, 32))


def lpc_base(name):
    return Image.open(os.path.join(ROOT, "lpc-base", name + ".png")).convert("RGBA")


def shift(img, dx, dy):
    out = Image.new("RGBA", img.size)
    out.alpha_composite(img, (dx, dy))
    return out


def fade(img, f):
    out = img.copy()
    out.putalpha(img.getchannel("A").point(lambda v: int(v * f)))
    return out


def critter_sheet(img):
    """A one-facing creature: four facings (east faces right, west is mirrored),
    a two-frame walk bob, a lunge for the attack and a fade for the death.
    Row per facing (south, west, east, north): idle, walk 1, walk 2, attack 1, attack 2;
    last row: death 1, death 2."""
    east = img
    west = img.transpose(Image.FLIP_LEFT_RIGHT)
    out = Image.new("RGBA", (5 * 32, 5 * 32))
    for r, base in enumerate((east, west, east, west)):
        dx = (0, -1, 1, 0)[r]
        dy = (1, 0, 0, -1)[r]
        frames = [base, shift(base, 0, -1), shift(base, 0, 1), shift(base, dx * 2, dy * 2), shift(base, dx * 4, dy * 4)]
        for c, f in enumerate(frames):
            out.alpha_composite(f, (c * 32, r * 32))
    out.alpha_composite(fade(shift(east, 0, 2), 0.6), (0, 4 * 32))
    out.alpha_composite(fade(shift(east, 0, 4), 0.25), (32, 4 * 32))
    return out


CRITTER_ANIMS = ";".join(
    [f"idle_{d}={r * 5}" for r, d in enumerate(("south", "west", "east", "north"))]
    + [f"walk_{d}={r * 5 + 1},{r * 5 + 2}@150" for r, d in enumerate(("south", "west", "east", "north"))]
    + [f"attack_{d}={r * 5 + 3},{r * 5 + 4}@120" for r, d in enumerate(("south", "west", "east", "north"))]
    + ["idle=0", "walk=1,2@150", "attack=3,4@120", "death=20,21@200"]
)


def lpc_four_way(name, tone):
    """LPC base creatures (snake, bat): 3 frames x 4 rows (north, west, south, east)."""
    img = mute(tint(lpc_base(name), *tone))
    out = Image.new("RGBA", (5 * 32, 5 * 32))
    order = {"south": 2, "west": 1, "east": 3, "north": 0}
    for r, d in enumerate(("south", "west", "east", "north")):
        src = order[d]
        frames = [img.crop((c * 32, src * 32, c * 32 + 32, src * 32 + 32)) for c in range(3)]
        lunge = (0, 2) if d == "south" else (-2, 0) if d == "west" else (2, 0) if d == "east" else (0, -2)
        for c, f in enumerate([frames[0], frames[1], frames[2], shift(frames[1], *lunge), shift(frames[2], lunge[0] * 2, lunge[1] * 2)]):
            out.alpha_composite(f, (c * 32, r * 32))
    s = img.crop((0, 2 * 32, 32, 3 * 32))
    out.alpha_composite(fade(shift(s, 0, 2), 0.6), (0, 4 * 32))
    out.alpha_composite(fade(shift(s, 0, 4), 0.25), (32, 4 * 32))
    return out


CRITTERS = {
    "rat": ("dc-mon/animals/grey_rat", ("#2a2622", "#9a9084", 0.1)),
    "crab": ("dc-mon/animals/giant_scorpion", ("#1a2a34", "#7a9aa8", 0.1)),
    "hound": ("dc-mon/animals/hound", ("#24160e", "#9a6a46", 0.15)),
    "marsh_hound": ("dc-mon/animals/jackal", ("#22281a", "#8a946a", 0.15)),
    "moth": ("dc-mon/animals/ghost_moth", ("#2a2826", "#b0aaa0", 0.1)),
    "lid_crawler": ("dc-mon/animals/giant_centipede", ("#120e0a", "#6a5a3a", 0.1)),
}
FOUR_WAY = {"adder": ("snake", ("#22261a", "#8a8a5a", 0.2))}


def stone(seed, w, h, tone=("#3a3833", "#a8a296")):
    tex = tint(dc("dc-dngn/wall/stone_gray0"), tone[0], tone[1], 0)
    out = Image.new("RGBA", (w, h))
    for x in range(0, w, 32):
        for y in range(0, h, 32):
            out.paste(tex, (x, y))
    return out


def object_sheet(draw, frames=4):
    """Objects: idle, then three frames of breaking (cracks, then fading rubble)."""
    out = Image.new("RGBA", (frames * 32, 32))
    for i in range(frames):
        out.alpha_composite(draw(i), (i * 32, 0))
    return out


def cracked(img, n, seed):
    out = img.copy()
    d = ImageDraw.Draw(out)
    rnd = random.Random(seed)
    for _ in range(n * 2):
        x, y = rnd.randint(8, 24), rnd.randint(8, 24)
        for _ in range(3):
            nx, ny = x + rnd.randint(-6, 6), y + rnd.randint(-6, 6)
            d.line([x, y, nx, ny], fill=(16, 14, 12, 255))
            x, y = nx, ny
    return out


def masked(tex, shape):
    m = Image.new("L", tex.size, 0)
    shape(ImageDraw.Draw(m))
    out = Image.new("RGBA", tex.size)
    out.paste(tex, (0, 0), m)
    return out


def cist(i):
    tex = stone(1, 32, 32)
    box = masked(tex, lambda d: d.rectangle([5, 10, 26, 28], fill=255))
    d = ImageDraw.Draw(box)
    d.rectangle([5, 10, 26, 28], outline=(40, 36, 32, 255))
    d.rectangle([4, 8, 27, 12], fill=(150, 144, 130, 255), outline=(60, 56, 50, 255))  # the lid stone
    if i == 0:
        return box
    box = cracked(box, i, 10 + i)
    if i == 3:
        box = fade(box.crop((0, 12, 32, 32)).resize((32, 20)), 0.5)
        out = Image.new("RGBA", (32, 32))
        out.alpha_composite(box, (0, 12))
        return out
    return box


def seal_stone(i):
    tex = stone(2, 32, 32, ("#30302c", "#9a968a"))
    disc = masked(tex, lambda d: d.ellipse([3, 3, 28, 30], fill=255))
    d = ImageDraw.Draw(disc)
    d.ellipse([3, 3, 28, 30], outline=(34, 32, 30, 255), width=2)
    d.ellipse([10, 10, 21, 23], outline=(220, 214, 196, 255))  # the salt seal
    d.line([16, 8, 16, 25], fill=(220, 214, 196, 255))
    return disc if i == 0 else cracked(disc, i * 2, 20 + i) if i < 3 else fade(cracked(disc, 6, 23), 0.35)


def lid(i):
    tex = stone(3, 32, 32, ("#1a1612", "#8a8070"))
    slab = masked(tex, lambda d: d.rectangle([2, 1, 29, 30], fill=255))
    d = ImageDraw.Draw(slab)
    d.rectangle([2, 1, 29, 30], outline=(120, 96, 50, 255))
    for y in range(6, 28, 4):  # the cut names
        d.line([7, y, 24 - (y % 7), y], fill=(176, 140, 70, 255))
    return slab if i == 0 else cracked(slab, i * 2, 30 + i) if i < 3 else fade(slab, 0.3)


def takers_stone(i):
    tex = stone(4, 32, 32, ("#4a4a44", "#d8d4c4"))
    st = masked(tex, lambda d: d.polygon([(10, 31), (8, 10), (13, 1), (20, 2), (24, 12), (22, 31)], fill=255))
    d = ImageDraw.Draw(st)
    d.line([12, 8, 20, 8], fill=(90, 86, 76, 255))  # notches of the takers' tally
    for y in range(12, 28, 3):
        d.line([12, y, 15, y], fill=(90, 86, 76, 255))
    return st


OBJECTS = {"cist": cist, "seal_stone": seal_stone, "lid": lid, "takers_stone": takers_stone}
OBJECT_ANIMS = "idle=0;break=1-3@150"


def main():
    if len(sys.argv) == 3 and sys.argv[1] == "--need":
        files = set(open(sys.argv[2]).read().split())
        need = set()
        for layers in RECIPES.values():
            for folder, variant, _ in layers:
                for anim in ANIMS:
                    rel = resolve(folder, anim, variant, lambda p: p in files)
                    if rel:
                        need.add(rel)
        print("\n".join(sorted(need)))
        return
    os.makedirs(OUT, exist_ok=True)
    used = set()
    specs = {}
    for name, layers in RECIPES.items():
        figure(name, layers, used).save(os.path.join(OUT, f"{name}.png"))
        specs[name] = ("64x64", figure_anims(name))
    for name, (path, tone) in CRITTERS.items():
        critter_sheet(mute(tint(dc(path), *tone))).save(os.path.join(OUT, f"{name}.png"))
        specs[name] = ("32x32", CRITTER_ANIMS)
    for name, (base, tone) in FOUR_WAY.items():
        lpc_four_way(base, tone).save(os.path.join(OUT, f"{name}.png"))
        specs[name] = ("32x32", CRITTER_ANIMS)
    for name, draw in OBJECTS.items():
        object_sheet(draw).save(os.path.join(OUT, f"{name}.png"))
        specs[name] = ("32x32", OBJECT_ANIMS)
    # Credits for exactly the generator files used.
    credits = {}
    with open(os.path.join(GEN, "CREDITS.csv"), newline="") as f:
        for row in csv.DictReader(f):
            credits[row["filename"].strip()] = row
    with open(os.path.join(OUT, "credits.csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["file", "authors", "licenses", "urls"])
        for rel in sorted(used):
            key = rel.removeprefix("spritesheets/")
            row = credits.get(key) or credits.get(os.path.dirname(key) + ".png") or {}
            w.writerow([key, (row.get("authors") or "?").strip(), (row.get("licenses") or "?").strip(), (row.get("urls") or "").strip()])
    with open(os.path.join(OUT, "anims.txt"), "w") as f:
        for name, (frame, spec) in specs.items():
            f.write(f"{name}\t{frame}\t{spec}\n")
    print(f"wrote {len(specs)} sheets to {os.path.relpath(OUT)}")


if __name__ == "__main__":
    main()
