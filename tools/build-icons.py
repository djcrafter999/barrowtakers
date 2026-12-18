"""Builds Barrowtakers' icon sheet (M6, issue #77): curse families, the
grasping overlay, every relic and its clean twin, charms, gear,
consumables, skills and statuses, plus the ground-item sheet.

Glyphs are game-icons.net SVGs (CC BY 3.0), rendered at 32 px on a dark
iron tile and tinted: curse icons and cursed relics in their family's
colour (the only saturated colours, docs/art-and-audio.md), clean twins
with a salt-white rim, gear in iron, charms in bone, skills in their
calling's colour.

  python3 tools/build-icons.py     writes art-source/bt-icons.png,
                                   art-source/bt-icons.anims.txt (the --anims list),
                                   art-source/bt-items.png and docs/credits/game-icons.csv

Needs `pip install cairosvg` and art-source/game-icons/ (a clone of
https://github.com/game-icons/icons).
"""
import io
import json
import math
import os
import cairosvg
from PIL import Image, ImageDraw

HERE = os.path.dirname(__file__)
ROOT = os.path.join(HERE, "..", "art-source")
GI = os.path.join(ROOT, "game-icons")
T = 32

# --- colours ------------------------------------------------------------------------
FAMILY = {  # the six curse colours
    "leaden": "#9a9ea6",
    "brine": "#3f8fd8",
    "gnawing": "#d8443a",
    "feeble": "#c8742e",
    "wightsworn": "#9ee0a0",
    "whispering": "#a46ae0",
}
IRON, BONE, SALT, GOLD = "#b8bcc2", "#d8d0b4", "#f4f2ea", "#d8b45a"
CALLING = {"spade": "#b89a6a", "bell": "#e6e0c8", "sling": "#c87a52"}

# --- what each icon is: (game-icons file, colour) ---------------------------------
CURSES = {
    "leaden": "lorc/anvil",
    "brine": "lorc/drop",
    "gnawing": "delapouite/front-teeth",
    "feeble": "lorc/shattered-sword",
    "wightsworn": "lorc/all-seeing-eye",
    "whispering": "lorc/lips",
}
GRASPING = "lorc/shadow-grasp"

RELICS = {  # cursed relics (their family colour comes from relics.json); clean twins share the glyph
    "brine_torc": "lorc/torc", "gull_brooch": "lorc/feather", "whalebone_comb": "lorc/comb",
    "drowned_cup": "lorc/trophy-cup", "sea_glass_eye": "lorc/crystal-eye", "hrothmund_helm": "lorc/visored-helm",
    "reed_circlet": "lorc/laurel-crown", "otter_pin": "delapouite/safety-pin", "eel_bangle": "lorc/eel",
    "heron_quill": "lorc/quill-ink", "silt_mirror": "lorc/mirror-mirror", "aelfrun_veil": "lorc/hood",
    "hound_collar": "lorc/spiked-collar", "fang_necklace": "lorc/fangs", "bone_whistle": "lorc/whistle",
    "iron_leash": "lorc/andromeda-chain", "hunt_horn": "lorc/hunting-horn", "cyneward_spear": "lorc/barbed-spear",
    "ash_ring": "lorc/fire-ring", "ember_bowl": "lorc/fire-bowl", "char_knife": "lorc/bone-knife",
    "cinder_beads": "lorc/prayer-beads", "smoke_glass": "lorc/glass-ball", "eadric_gauntlet": "lorc/gauntlet",
    "twin_rings": "lorc/diamond-ring", "split_coin": "lorc/crown-coin", "brother_blade": "lorc/broadsword",
    "shared_cup": "lorc/wine-glass", "two_faced_mask": "lorc/cracked-mask", "twin_circlets": "lorc/jewel-crown",
    "nail_bracelet": "lorc/nails", "lid_tablet": "lorc/stone-tablet", "last_breath_flask": "lorc/fizzing-flask",
    "unrung_bell": "lorc/ringing-bell", "burial_chain": "lorc/gem-chain", "crown_half_sun": "lorc/sun",
    "crown_half_moon": "lorc/moon",
}
GEAR = {
    "iron_spade": ("lorc/spade", IRON), "handbell": ("lorc/ringing-bell", IRON), "leather_sling": ("lorc/sling", IRON),
    "waxed_jerkin": ("lorc/leather-vest", IRON), "leather_cap": ("delapouite/billed-cap", IRON),
    "marsh_boots": ("lorc/boots", IRON), "takers_coat": ("lorc/cloak", IRON), "barrow_mattock": ("lorc/war-pick", IRON),
    "lych_bell": ("lorc/bell-shield", IRON), "gutstring_sling": ("lorc/sling", "#c8a878"),
    "coffin_lid_buckler": ("lorc/coffin", IRON), "iron_cap": ("lorc/crested-helmet", IRON),
    "hobnail_boots": ("delapouite/steeltoe-boots", IRON), "kingsbane_spade": ("lorc/spade", GOLD),
    "tenor_bell": ("lorc/ringing-bell", GOLD), "bone_sling": ("lorc/sling", BONE), "barrowmail": ("lorc/chain-mail", IRON),
    "gravewarden_helm": ("lorc/black-knight-helm", IRON), "wightwalker_boots": ("lorc/boots", "#9ee0a0"),
}
CHARMS = {
    "lead_pin": ("lorc/pin", BONE), "salt_knot": ("delapouite/knot", SALT), "rowan_tooth": ("lorc/tree-branch", BONE),
    "iron_nail": ("delapouite/coiled-nail", IRON), "blind_eye": ("lorc/eye-target", BONE), "wax_plug": ("lorc/wax-seal", BONE),
    "hound_tooth": ("lorc/tooth", BONE), "wenna_comb": ("lorc/comb", SALT), "hasket_ledger": ("lorc/black-book", BONE),
}
CONSUMABLES = {
    "tonic": ("lorc/round-bottom-flask", "#8ab87a"), "tonic_large": ("lorc/bubbling-flask", "#8ab87a"),
    "focus_draught": ("lorc/standing-potion", "#6a9ad8"), "grave_salt": ("lorc/salt-shaker", SALT),
}
SKILLS = {
    "spadework": ("lorc/dig-dug", "spade"), "shore_up": ("lorc/stone-wall", "spade"), "bury": ("lorc/hasty-grave", "spade"),
    "earthbreaker": ("lorc/earth-crack", "spade"), "toll": ("lorc/ringing-bell", "bell"), "knell": ("lorc/sound-waves", "bell"),
    "hush": ("lorc/silence", "bell"), "passing_bell": ("lorc/bell-shield", "bell"), "sling_stone": ("lorc/stone-pile", "sling"),
    "pepper_shot": ("lorc/chili-pepper", "sling"), "tripline": ("lorc/foot-trip", "sling"), "volley": ("lorc/arrow-cluster", "sling"),
}
MONSTER_SKILLS = {  # NPC skills and the statuses they leave
    "grasp": ("lorc/monster-grasp", FAMILY["wightsworn"]), "spray": ("lorc/water-splash", FAMILY["brine"]),
    "claim": ("lorc/evil-hand", "#7a5aa0"), "drowner_pull": ("lorc/whirlpool-shuriken", FAMILY["brine"]),
    "reed_drown": ("lorc/reed", "#7a9a4a"), "hound_bite": ("lorc/wolf-head", "#b0603a"),
    "hound_howl": ("lorc/wolf-howl", "#b0603a"), "husk_flare": ("lorc/flame", "#d06a2a"),
    "ash_burst": ("lorc/fire-wave", "#d06a2a"), "twin_swap": ("lorc/swap-bag", IRON),
    "saelred_knock": ("lorc/stone-tablet", GOLD),
}
STATUSES = {
    "chilled": ("lorc/snowflake-2", "#a8c8e8"), "shored": ("lorc/stone-wall", CALLING["spade"]),
    "buried": ("lorc/hasty-grave", CALLING["spade"]), "knelled": ("lorc/sound-waves", CALLING["bell"]),
    "peppered": ("lorc/chili-pepper", CALLING["sling"]), "tripped": ("lorc/foot-trip", CALLING["sling"]),
    "salted": ("lorc/salt-shaker", SALT), "drowned": ("lorc/drowning", FAMILY["brine"]),
    "bleeding": ("lorc/bleeding-wound", "#c03a30"), "burning": ("lorc/flame", "#d06a2a"),
    "deafened": ("lorc/human-ear", "#a0a0a0"), "kneeling": ("lorc/crowned-skull", GOLD),
}
# Ground items (the items sheet the inventory module draws on the floor).
GROUND = {"coin": ("lorc/coins", GOLD), "tail": ("lorc/rat", BONE), "fang": ("lorc/fangs", BONE),
          "potion": ("lorc/round-bottom-flask", "#8ab87a"), "sword": ("lorc/broadsword", IRON),
          "helmet": ("lorc/visored-helm", IRON), "shield": ("lorc/checked-shield", IRON),
          "ring": ("lorc/diamond-ring", GOLD), "bolt": ("lorc/stone-pile", BONE), "frost": ("lorc/snowflake-2", "#a8c8e8"),
          "heal": ("lorc/health-normal", "#c05a50"), "venom": ("lorc/poison-bottle", "#8ab84a")}


def find(path):
    p = os.path.join(GI, path + ".svg")
    if os.path.exists(p):
        return p
    # The same name by another author.
    name = os.path.basename(path)
    for author in sorted(os.listdir(GI)):
        q = os.path.join(GI, author, name + ".svg")
        if os.path.exists(q):
            return q
    raise SystemExit(f"no game-icons file {path}")


def glyph(path, colour, size=26):
    png = cairosvg.svg2png(url=find(path), output_width=size * 4, output_height=size * 4)
    g = Image.open(io.BytesIO(png)).convert("L").resize((size, size), Image.LANCZOS)  # white glyph on black
    c = tuple(int(colour[i : i + 2], 16) for i in (1, 3, 5))
    out = Image.new("RGBA", (size, size), c + (0,))
    out.putalpha(g)
    return out


def tile(fill="#1e1c1a", edge="#4a4640"):
    t = Image.new("RGBA", (T, T))
    d = ImageDraw.Draw(t)
    d.rounded_rectangle([1, 1, T - 2, T - 2], 5, fill=fill, outline=edge)
    return t


def icon(path, colour, rim=None, framed=True, size=24):
    t = tile() if framed else Image.new("RGBA", (T, T))
    g = glyph(path, colour, size)
    sh = Image.new("RGBA", g.size, (0, 0, 0, 0))
    sh.putalpha(g.getchannel("A").point(lambda v: v * 0.8))
    o = (T - size) // 2
    t.alpha_composite(sh, (o + 1, o + 1))
    t.alpha_composite(g, (o, o))
    if rim:
        ImageDraw.Draw(t).rounded_rectangle([0, 0, T - 1, T - 1], 6, outline=rim, width=2)
    return t


def main():
    relics = json.load(open(os.path.join(HERE, "..", "content", "items", "relics.json")))
    family = {r["id"]: next((f for f in FAMILY if f in r["tags"]), "leaden") for r in relics}
    used = set()
    icons = []  # (name, image)

    def add(name, path, colour, **kw):
        used.add(os.path.relpath(find(path), GI))
        icons.append((name, icon(path, colour, **kw)))

    add("idle", CONSUMABLES["tonic"][0], CONSUMABLES["tonic"][1])
    for f, p in CURSES.items():
        add(f, p, FAMILY[f])
    used.add(os.path.relpath(find(GRASPING), GI))
    icons.append(("grasping", icon(GRASPING, "#e8e4d8", framed=False, size=30)))  # an overlay, drawn over a curse icon
    for name, p in RELICS.items():
        add(name, p, FAMILY[family.get(name, "leaden")])
        add(name + "_clean", p, BONE, rim=SALT)
    for name, (p, c) in {**GEAR, **CHARMS, **CONSUMABLES, **MONSTER_SKILLS, **STATUSES}.items():
        add(name, p, c)
    for name, (p, cal) in SKILLS.items():
        add(name, p, CALLING[cal])

    # The sheet keeps every animation name the old one had, so items, skills and statuses need no change.
    old = json.load(open(os.path.join(HERE, "..", "content", "sprites", "bt-icons.sprite.json")))["animations"]
    names = [n for n, _ in icons]
    missing = [n for n in old if n not in names]
    if missing:
        raise SystemExit("no icon for: " + ", ".join(missing))
    cols = 16
    rows = math.ceil(len(icons) / cols)
    sheet = Image.new("RGBA", (cols * T, rows * T))
    for i, (_, im) in enumerate(icons):
        sheet.alpha_composite(im, ((i % cols) * T, (i // cols) * T))
    sheet.save(os.path.join(ROOT, "bt-icons.png"))
    with open(os.path.join(ROOT, "bt-icons.anims.txt"), "w") as f:
        f.write(";".join(f"{n}={i}" for i, n in enumerate(names)))

    ground_names = list(GROUND)
    g = Image.new("RGBA", ((len(GROUND) + 1) * T, T))
    g.alpha_composite(icon(*GROUND["coin"], framed=False), (0, 0))  # idle
    for i, n in enumerate(ground_names):
        used.add(os.path.relpath(find(GROUND[n][0]), GI))
        g.alpha_composite(icon(*GROUND[n], framed=False), ((i + 1) * T, 0))
    g.save(os.path.join(ROOT, "bt-items.png"))
    with open(os.path.join(ROOT, "bt-items.anims.txt"), "w") as f:
        f.write(";".join(["idle=0"] + [f"{n}={i + 1}" for i, n in enumerate(ground_names)]))

    os.makedirs(os.path.join(HERE, "..", "docs", "credits"), exist_ok=True)
    with open(os.path.join(HERE, "..", "docs", "credits", "game-icons.csv"), "w") as f:
        f.write("file,author,license,source\n")
        for u in sorted(used):
            author = u.split(os.sep)[0]
            f.write(f"{u},{author},CC BY 3.0,https://game-icons.net\n")
    print(f"{len(icons)} icons, {len(GROUND)} ground items, {len(used)} game-icons files")


if __name__ == "__main__":
    main()
