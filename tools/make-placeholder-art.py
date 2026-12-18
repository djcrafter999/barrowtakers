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
    ("shallows", "#4f7a7a", "waves"),
    ("kennel_bars", "#6e6a62", "bars"),
    ("straw", "#a08a50", "tufts"),
    ("ash", "#7a746c", "ashes"),
    ("charred_floor", "#4a4440", "flags"),
    ("hearth", "#3a2a22", "embers"),
    ("mirror_floor", "#8c96a0", "flags"),
    ("coffin", "#3a2e26", "coffin"),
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
    elif pattern == "bars":
        d.rectangle([x0, y0 + 2, x0 + T - 1, y0 + 5], fill="#3a3632")
        d.rectangle([x0, y0 + 26, x0 + T - 1, y0 + 29], fill="#3a3632")
        for x in range(3, T, 7):
            d.rectangle([x0 + x, y0, x0 + x + 2, y0 + T - 1], fill="#2a2622")
    elif pattern == "ashes":
        for k in range(0, T * T, 23):
            x, y = (k * 7) % T, (k * 11 // T) % T
            if (x + 2 * y) % 5 == 0:
                d.point([x0 + x, y0 + y], fill=light if (x % 3) else dark)
        d.line([x0 + 4, y0 + 22, x0 + 12, y0 + 20, x0 + 20, y0 + 23, x0 + 28, y0 + 21], fill=light)
    elif pattern == "coffin":
        d.rectangle([x0, y0, x0 + T - 1, y0 + T - 1], fill="#241c16")
        d.rectangle([x0 + 2, y0, x0 + T - 3, y0 + T - 1], fill=base, outline="#1a1410")
        for y in (8, 24):
            d.line([x0 + 4, y0 + y, x0 + T - 5, y0 + y], fill=dark)
        for x, y in ((6, 4), (25, 4), (6, 28), (25, 28)):
            d.point((x0 + x, y0 + y), fill="#a8a296")
    elif pattern == "embers":
        d.ellipse([x0 + 4, y0 + 4, x0 + 27, y0 + 27], fill="#2a1a14", outline="#7a3a1a", width=2)
        for x, y in ((10, 12), (18, 9), (14, 19), (21, 18)):
            d.ellipse([x0 + x, y0 + y, x0 + x + 3, y0 + y + 3], fill="#e07030")
    elif pattern == "waves":
        for y in range(4, T, 8):
            d.arc([x0 + 2, y0 + y, x0 + 14, y0 + y + 6], 200, 340, fill=light)
            d.arc([x0 + 16, y0 + y + 3, x0 + 28, y0 + y + 9], 200, 340, fill=light)


# Item and status icons, one 32 x 32 frame each: (animation name, drawing, colour).
FAMILY = {
    "leaden": "#8c8c8c",
    "brine": "#3f7fd0",
    "gnawing": "#d03a3a",
    "feeble": "#b0643a",
    "wightsworn": "#b8f0b0",
    "whispering": "#9a5ad0",
}
ICONS = [
    ("leaden", "anvil", FAMILY["leaden"]),
    ("brine", "drop", FAMILY["brine"]),
    ("gnawing", "teeth", FAMILY["gnawing"]),
    ("feeble", "blade", FAMILY["feeble"]),
    ("wightsworn", "eye", FAMILY["wightsworn"]),
    ("whispering", "mouth", FAMILY["whispering"]),
    ("grasping", "hand", "#e0d0a0"),
    ("brine_torc", "torc", FAMILY["brine"]),
    ("gull_brooch", "brooch", FAMILY["leaden"]),
    ("whalebone_comb", "comb", FAMILY["gnawing"]),
    ("drowned_cup", "cup", FAMILY["feeble"]),
    ("sea_glass_eye", "eye", FAMILY["wightsworn"]),
    ("hrothmund_helm", "helm", FAMILY["brine"]),
    ("tonic", "flask", "#c03050"),
    ("focus_draught", "flask", "#4080d0"),
    ("chilled", "flake", "#a0d8f0"),
    ("grasp", "hand", "#b8f0b0"),
    ("spray", "drop", "#e8f4ff"),
    # Gear (M2)
    ("iron_spade", "spade", "#9aa0a8"),
    ("handbell", "bell", "#c9a54a"),
    ("leather_sling", "sling", "#8a5a34"),
    ("waxed_jerkin", "jerkin", "#7a6a48"),
    # Spade skills and statuses (M2)
    ("spadework", "spade", "#d0b070"),
    ("shore_up", "shield", "#8a7a5a"),
    ("bury", "mound", "#6a5638"),
    ("earthbreaker", "crack", "#a07040"),
    ("shored", "shield", "#c8b890"),
    ("buried", "mound", "#4a3a2a"),
    # Bell skills and statuses (M2)
    ("toll", "bell", "#80c080"),
    ("knell", "rings", "#c9a54a"),
    ("hush", "hush", "#5a6a8a"),
    ("passing_bell", "bell", "#f0ece0"),
    ("knelled", "rings", "#a0a0a0"),
    # Sling skills and statuses (M2)
    ("sling_stone", "stone", "#a0a0a0"),
    ("pepper_shot", "pepper", "#c04020"),
    ("tripline", "rope", "#c8b890"),
    ("volley", "volley", "#a0a0a0"),
    ("peppered", "pepper", "#e07030"),
    ("tripped", "rope", "#8a7a5a"),
    # Tier 1 gear (M2)
    ("leather_cap", "cap", "#8a5a34"),
    ("marsh_boots", "boots", "#5a4a30"),
    ("takers_coat", "jerkin", "#4a5a6a"),
    # Charms and grave-salt (M2): a cord and the family colour
    ("lead_pin", "charm_pin", FAMILY["leaden"]),
    ("salt_knot", "charm_knot", FAMILY["brine"]),
    ("rowan_tooth", "charm_tooth", FAMILY["gnawing"]),
    ("iron_nail", "charm_nail", FAMILY["feeble"]),
    ("blind_eye", "charm_eye", FAMILY["wightsworn"]),
    ("wax_plug", "charm_plug", FAMILY["whispering"]),
    ("grave_salt", "salt", "#f4f1e6"),
    ("salted", "salt", "#d8d0b0"),
    ("claim", "hand", "#3a2a3a"),
    # Reedbarrow relics (M2)
    ("reed_circlet", "circlet", FAMILY["whispering"]),
    ("otter_pin", "pin", FAMILY["gnawing"]),
    ("eel_bangle", "bangle", FAMILY["brine"]),
    ("heron_quill", "quill", FAMILY["feeble"]),
    ("silt_mirror", "mirror", FAMILY["leaden"]),
    ("aelfrun_veil", "veil", FAMILY["whispering"]),
    # Reedbarrow monster skills and status (M2)
    ("drowner_pull", "hand", "#4f7a7a"),
    ("reed_drown", "drop", "#4f7a7a"),
    ("drowned", "drop", "#2a4a6a"),
    # Houndbarrow relics, monster skills and status (M4)
    ("hound_collar", "collar", FAMILY["wightsworn"]),
    ("fang_necklace", "fangs", FAMILY["gnawing"]),
    ("bone_whistle", "whistle", FAMILY["whispering"]),
    ("iron_leash", "chain", FAMILY["leaden"]),
    ("hunt_horn", "horn", FAMILY["feeble"]),
    ("cyneward_spear", "spear", FAMILY["wightsworn"]),
    ("hound_bite", "teeth", "#a03030"),
    ("hound_howl", "rings", "#7a6a5a"),
    ("bleeding", "drop", "#a01818"),
    # Ashbarrow relics, monster skills and status (M4)
    ("ash_ring", "ring", FAMILY["gnawing"]),
    ("ember_bowl", "bowl", FAMILY["brine"]),
    ("char_knife", "blade", "#2a2420"),
    ("cinder_beads", "beads", FAMILY["whispering"]),
    ("smoke_glass", "glass", FAMILY["leaden"]),
    ("eadric_gauntlet", "gauntlet", FAMILY["gnawing"]),
    ("husk_flare", "flame", "#e07030"),
    ("ash_burst", "rings", "#e07030"),
    ("burning", "flame", "#f0a030"),
    # Tier 2 gear and the strong tonic (M4)
    ("barrow_mattock", "mattock", "#7a7a80"),
    ("lych_bell", "bell", "#8a9aa0"),
    ("gutstring_sling", "sling", "#c0a080"),
    ("coffin_lid_buckler", "buckler", "#6a5038"),
    ("iron_cap", "cap", "#8a8a90"),
    ("hobnail_boots", "boots", "#3a3028"),
    ("tonic_large", "flask", "#e02040"),
    # Act 2 quest items (M4)
    ("hound_tooth", "tooth", "#f0e8d8"),
    ("wenna_comb", "comb", "#c8c4d8"),
    ("hasket_ledger", "book", "#5a3a7a"),
    # Twinbarrow relics and monster skill (M5)
    ("twin_rings", "ring", FAMILY["whispering"]),
    ("split_coin", "coin", FAMILY["feeble"]),
    ("brother_blade", "blade", FAMILY["wightsworn"]),
    ("shared_cup", "cup", FAMILY["brine"]),
    ("two_faced_mask", "mask", FAMILY["leaden"]),
    ("twin_circlets", "circlet", FAMILY["whispering"]),
    ("twin_swap", "mirror", "#8c96a0"),
    # Long Barrow relics, monster skill and status (M5)
    ("nail_bracelet", "bangle", FAMILY["gnawing"]),
    ("lid_tablet", "book", FAMILY["whispering"]),
    ("last_breath_flask", "flask", FAMILY["brine"]),
    ("unrung_bell", "bell", FAMILY["wightsworn"]),
    ("burial_chain", "chain", FAMILY["leaden"]),
    ("saelred_knock", "rings", "#6a5a4a"),
    ("deafened", "hush", "#8a7a9a"),
    # The crown halves (M5)
    ("crown_half_sun", "crown_half", "#e0c050"),
    ("crown_half_moon", "crown_half", "#c8c8e0"),
    ("kneeling", "mound", "#d8d0c0"),
    # Tier 3 gear (M5)
    ("kingsbane_spade", "spade", "#c8ccd4"),
    ("tenor_bell", "bell", "#e0b040"),
    ("bone_sling", "sling", "#e8e0c8"),
    ("barrowmail", "jerkin", "#8a9098"),
    ("gravewarden_helm", "helm", "#6a7a8a"),
    ("wightwalker_boots", "boots", "#b8c4d0"),
]
# Relics with a clean twin (a `<name>_clean` frame with a salt-white ground).
RELICS = [
    "brine_torc", "gull_brooch", "whalebone_comb", "drowned_cup", "sea_glass_eye", "hrothmund_helm",
    "reed_circlet", "otter_pin", "eel_bangle", "heron_quill", "silt_mirror", "aelfrun_veil",
    "hound_collar", "fang_necklace", "bone_whistle", "iron_leash", "hunt_horn", "cyneward_spear",
    "ash_ring", "ember_bowl", "char_knife", "cinder_beads", "smoke_glass", "eadric_gauntlet",
    "twin_rings", "split_coin", "brother_blade", "shared_cup", "two_faced_mask", "twin_circlets",
    "nail_bracelet", "lid_tablet", "last_breath_flask", "unrung_bell", "burial_chain",
    "crown_half_sun", "crown_half_moon",
]


def icon(d, x0, y0, kind, colour, ground=None):
    if ground is not None:
        d.ellipse([x0 + 1, y0 + 1, x0 + 30, y0 + 30], fill=ground)
    c, k = colour, "#1a1a1a"
    if kind == "anvil":
        d.polygon([(x0 + 5, y0 + 10), (x0 + 27, y0 + 10), (x0 + 22, y0 + 16), (x0 + 10, y0 + 16)], fill=c, outline=k)
        d.rectangle([x0 + 13, y0 + 16, x0 + 19, y0 + 22], fill=c, outline=k)
        d.rectangle([x0 + 8, y0 + 22, x0 + 24, y0 + 26], fill=c, outline=k)
    elif kind == "drop":
        d.polygon([(x0 + 16, y0 + 4), (x0 + 9, y0 + 18), (x0 + 23, y0 + 18)], fill=c)
        d.ellipse([x0 + 9, y0 + 12, x0 + 23, y0 + 27], fill=c, outline=k)
    elif kind == "teeth":
        d.rectangle([x0 + 5, y0 + 9, x0 + 27, y0 + 23], fill="#f0e8e0", outline=c, width=3)
        for x in range(8, 26, 5):
            d.polygon([(x0 + x, y0 + 11), (x0 + x + 4, y0 + 11), (x0 + x + 2, y0 + 16)], fill=c)
    elif kind == "blade":
        d.polygon([(x0 + 6, y0 + 26), (x0 + 24, y0 + 6), (x0 + 27, y0 + 9), (x0 + 9, y0 + 28)], fill=c, outline=k)
        d.line([x0 + 14, y0 + 15, x0 + 18, y0 + 20], fill=k, width=2)
    elif kind == "eye":
        d.ellipse([x0 + 3, y0 + 9, x0 + 28, y0 + 23], fill="#f4f4ec", outline=k)
        d.ellipse([x0 + 11, y0 + 10, x0 + 21, y0 + 22], fill=c, outline=k)
        d.ellipse([x0 + 14, y0 + 13, x0 + 18, y0 + 19], fill=k)
    elif kind == "mouth":
        d.ellipse([x0 + 6, y0 + 9, x0 + 26, y0 + 25], fill=c, outline=k)
        d.ellipse([x0 + 11, y0 + 13, x0 + 21, y0 + 21], fill=k)
    elif kind == "hand":
        d.rectangle([x0 + 9, y0 + 14, x0 + 23, y0 + 27], fill=c, outline=k)
        for x in (9, 13, 17, 21):
            d.rectangle([x0 + x, y0 + 5, x0 + x + 2, y0 + 14], fill=c, outline=k)
    elif kind == "torc":
        d.arc([x0 + 5, y0 + 5, x0 + 27, y0 + 27], 300, 240, fill=c, width=4)
        d.ellipse([x0 + 6, y0 + 20, x0 + 11, y0 + 25], fill=c, outline=k)
        d.ellipse([x0 + 21, y0 + 20, x0 + 26, y0 + 25], fill=c, outline=k)
    elif kind == "brooch":
        d.ellipse([x0 + 6, y0 + 6, x0 + 26, y0 + 26], fill=c, outline=k, width=2)
        d.line([x0 + 4, y0 + 24, x0 + 28, y0 + 8], fill="#d0d0d0", width=2)
    elif kind == "comb":
        d.rectangle([x0 + 5, y0 + 8, x0 + 27, y0 + 13], fill="#ece4d0", outline=k)
        for x in range(6, 27, 3):
            d.line([x0 + x, y0 + 13, x0 + x, y0 + 25], fill="#ece4d0")
        d.rectangle([x0 + 5, y0 + 8, x0 + 27, y0 + 10], fill=c)
    elif kind == "cup":
        d.polygon([(x0 + 6, y0 + 6), (x0 + 26, y0 + 6), (x0 + 21, y0 + 18), (x0 + 11, y0 + 18)], fill=c, outline=k)
        d.rectangle([x0 + 15, y0 + 18, x0 + 17, y0 + 24], fill=c)
        d.rectangle([x0 + 10, y0 + 24, x0 + 22, y0 + 27], fill=c, outline=k)
    elif kind == "helm":
        d.pieslice([x0 + 5, y0 + 5, x0 + 27, y0 + 30], 180, 360, fill=c, outline=k)
        d.rectangle([x0 + 5, y0 + 17, x0 + 27, y0 + 20], fill="#e8e0c0", outline=k)
        d.rectangle([x0 + 15, y0 + 17, x0 + 17, y0 + 27], fill=c, outline=k)
    elif kind == "flask":
        d.rectangle([x0 + 13, y0 + 4, x0 + 19, y0 + 11], fill="#d8d0c0", outline=k)
        d.ellipse([x0 + 7, y0 + 10, x0 + 25, y0 + 28], fill=c, outline=k)
    elif kind == "spade":
        d.line([x0 + 16, y0 + 3, x0 + 16, y0 + 18], fill="#7a5a3a", width=3)
        d.rectangle([x0 + 12, y0 + 3, x0 + 20, y0 + 6], fill="#7a5a3a", outline=k)
        d.polygon([(x0 + 10, y0 + 17), (x0 + 22, y0 + 17), (x0 + 21, y0 + 26), (x0 + 16, y0 + 30), (x0 + 11, y0 + 26)], fill=c, outline=k)
    elif kind == "bell":
        d.rectangle([x0 + 14, y0 + 3, x0 + 18, y0 + 9], fill="#7a5a3a", outline=k)
        d.polygon([(x0 + 11, y0 + 9), (x0 + 21, y0 + 9), (x0 + 25, y0 + 24), (x0 + 7, y0 + 24)], fill=c, outline=k)
        d.ellipse([x0 + 14, y0 + 23, x0 + 18, y0 + 28], fill=k)
    elif kind == "sling":
        d.line([x0 + 4, y0 + 6, x0 + 13, y0 + 20], fill=c, width=2)
        d.line([x0 + 28, y0 + 6, x0 + 19, y0 + 20], fill=c, width=2)
        d.ellipse([x0 + 11, y0 + 17, x0 + 21, y0 + 26], fill=c, outline=k)
        d.ellipse([x0 + 14, y0 + 19, x0 + 18, y0 + 23], fill="#a0a0a0")
    elif kind == "jerkin":
        d.polygon([(x0 + 6, y0 + 8), (x0 + 12, y0 + 5), (x0 + 16, y0 + 9), (x0 + 20, y0 + 5), (x0 + 26, y0 + 8), (x0 + 24, y0 + 14), (x0 + 23, y0 + 28), (x0 + 9, y0 + 28), (x0 + 8, y0 + 14)], fill=c, outline=k)
        d.line([x0 + 16, y0 + 9, x0 + 16, y0 + 28], fill=k)
    elif kind == "shield":
        d.polygon([(x0 + 7, y0 + 5), (x0 + 25, y0 + 5), (x0 + 25, y0 + 17), (x0 + 16, y0 + 28), (x0 + 7, y0 + 17)], fill=c, outline=k)
        d.line([x0 + 16, y0 + 7, x0 + 16, y0 + 25], fill=k)
    elif kind == "mound":
        d.pieslice([x0 + 3, y0 + 10, x0 + 29, y0 + 38], 180, 360, fill=c, outline=k)
        d.rectangle([x0 + 14, y0 + 6, x0 + 18, y0 + 14], fill="#d8d4c8", outline=k)
    elif kind == "crack":
        d.rectangle([x0 + 3, y0 + 18, x0 + 29, y0 + 28], fill=c, outline=k)
        d.line([x0 + 6, y0 + 28, x0 + 12, y0 + 20, x0 + 17, y0 + 25, x0 + 22, y0 + 16, x0 + 26, y0 + 22], fill=k, width=2)
        for x, y in ((8, 10), (16, 6), (24, 9)):
            d.rectangle([x0 + x, y0 + y, x0 + x + 3, y0 + y + 3], fill=c, outline=k)
    elif kind == "rings":
        for r in (4, 8, 12):
            d.arc([x0 + 16 - r, y0 + 16 - r, x0 + 16 + r, y0 + 16 + r], 0, 360, fill=c, width=2)
        d.ellipse([x0 + 14, y0 + 14, x0 + 18, y0 + 18], fill=c)
    elif kind == "hush":
        d.ellipse([x0 + 5, y0 + 5, x0 + 27, y0 + 27], fill=c, outline=k)
        d.line([x0 + 10, y0 + 18, x0 + 22, y0 + 18], fill=k, width=2)
        d.rectangle([x0 + 15, y0 + 8, x0 + 17, y0 + 24], fill="#f0ece0")
    elif kind == "stone":
        d.ellipse([x0 + 9, y0 + 9, x0 + 23, y0 + 22], fill=c, outline=k)
        for i in range(3):
            d.line([x0 + 2 + i * 2, y0 + 12 + i * 3, x0 + 8, y0 + 12 + i * 3], fill=c)
    elif kind == "pepper":
        for x, y in ((8, 8), (18, 6), (12, 16), (22, 15), (7, 23), (17, 24)):
            d.ellipse([x0 + x, y0 + y, x0 + x + 5, y0 + y + 5], fill=c, outline=k)
    elif kind == "rope":
        d.line([x0 + 3, y0 + 20, x0 + 29, y0 + 20], fill=c, width=3)
        d.rectangle([x0 + 3, y0 + 14, x0 + 6, y0 + 28], fill="#7a5a3a", outline=k)
        d.rectangle([x0 + 26, y0 + 14, x0 + 29, y0 + 28], fill="#7a5a3a", outline=k)
        d.arc([x0 + 10, y0 + 6, x0 + 22, y0 + 18], 180, 360, fill=k, width=2)
    elif kind == "volley":
        for x, y in ((6, 6), (16, 4), (24, 10), (8, 16), (18, 14), (12, 24), (22, 22)):
            d.ellipse([x0 + x, y0 + y, x0 + x + 5, y0 + y + 5], fill=c, outline=k)
    elif kind == "cap":
        d.pieslice([x0 + 6, y0 + 8, x0 + 26, y0 + 30], 180, 360, fill=c, outline=k)
        d.rectangle([x0 + 4, y0 + 18, x0 + 28, y0 + 21], fill=c, outline=k)
    elif kind == "boots":
        for x in (5, 17):
            d.rectangle([x0 + x, y0 + 6, x0 + x + 7, y0 + 22], fill=c, outline=k)
            d.rectangle([x0 + x, y0 + 20, x0 + x + 10, y0 + 26], fill=c, outline=k)
    elif kind.startswith("charm_"):
        d.arc([x0 + 6, y0 + 2, x0 + 26, y0 + 22], 0, 180, fill="#5a4a30", width=2)
        part = kind[6:]
        if part == "pin":
            d.line([x0 + 16, y0 + 12, x0 + 16, y0 + 29], fill=c, width=3)
            d.ellipse([x0 + 12, y0 + 10, x0 + 20, y0 + 18], fill=c, outline=k)
        elif part == "knot":
            d.ellipse([x0 + 9, y0 + 14, x0 + 19, y0 + 24], outline=c, width=3)
            d.ellipse([x0 + 14, y0 + 17, x0 + 24, y0 + 27], outline=c, width=3)
        elif part == "tooth":
            d.polygon([(x0 + 11, y0 + 13), (x0 + 21, y0 + 13), (x0 + 16, y0 + 29)], fill="#f0e8e0", outline=c)
        elif part == "nail":
            d.rectangle([x0 + 11, y0 + 12, x0 + 21, y0 + 15], fill=c, outline=k)
            d.polygon([(x0 + 14, y0 + 15), (x0 + 18, y0 + 15), (x0 + 16, y0 + 30)], fill=c, outline=k)
        elif part == "eye":
            d.ellipse([x0 + 7, y0 + 14, x0 + 25, y0 + 26], fill=c, outline=k)
            d.line([x0 + 8, y0 + 20, x0 + 24, y0 + 20], fill=k, width=2)
        elif part == "plug":
            d.rounded_rectangle([x0 + 10, y0 + 13, x0 + 22, y0 + 28], radius=4, fill=c, outline=k)
    elif kind == "salt":
        d.polygon([(x0 + 4, y0 + 27), (x0 + 16, y0 + 9), (x0 + 28, y0 + 27)], fill=c, outline=k)
        for x, y in ((12, 22), (17, 17), (20, 24)):
            d.point((x0 + x, y0 + y), fill=k)
    elif kind == "circlet":
        d.ellipse([x0 + 4, y0 + 10, x0 + 28, y0 + 24], outline=c, width=3)
        for x in (8, 14, 20, 25):
            d.line([x0 + x, y0 + 12, x0 + x - 1, y0 + 4], fill="#7a9a5a", width=2)
    elif kind == "pin":
        d.line([x0 + 8, y0 + 26, x0 + 24, y0 + 6], fill="#c0c0b0", width=2)
        d.ellipse([x0 + 18, y0 + 3, x0 + 28, y0 + 13], fill=c, outline=k)
    elif kind == "bangle":
        d.ellipse([x0 + 5, y0 + 8, x0 + 27, y0 + 26], outline=c, width=4)
        d.ellipse([x0 + 22, y0 + 12, x0 + 27, y0 + 17], fill=k)
    elif kind == "quill":
        d.polygon([(x0 + 6, y0 + 28), (x0 + 22, y0 + 4), (x0 + 27, y0 + 8), (x0 + 10, y0 + 28)], fill="#e8e4d8", outline=k)
        d.line([x0 + 6, y0 + 28, x0 + 24, y0 + 6], fill=c, width=2)
    elif kind == "mirror":
        d.ellipse([x0 + 7, y0 + 3, x0 + 25, y0 + 21], fill="#8a9a8a", outline=c, width=3)
        d.rectangle([x0 + 14, y0 + 21, x0 + 18, y0 + 29], fill=c, outline=k)
    elif kind == "veil":
        d.polygon([(x0 + 16, y0 + 3), (x0 + 27, y0 + 28), (x0 + 5, y0 + 28)], fill=c, outline=k)
        for x in (10, 16, 22):
            d.line([x0 + x, y0 + 14, x0 + x, y0 + 28], fill="#4f7a7a", width=1)
    elif kind == "collar":
        d.ellipse([x0 + 4, y0 + 6, x0 + 28, y0 + 26], outline=c, width=5)
        for x, y in ((6, 14), (14, 6), (24, 10), (25, 20), (14, 24)):
            d.ellipse([x0 + x, y0 + y, x0 + x + 3, y0 + y + 3], fill="#e0d8b0")
    elif kind == "fangs":
        d.arc([x0 + 3, y0 + 2, x0 + 29, y0 + 22], 20, 160, fill="#8a6a4a", width=2)
        for x in (7, 12, 17, 22):
            d.polygon([(x0 + x, y0 + 16), (x0 + x + 4, y0 + 16), (x0 + x + 2, y0 + 29)], fill="#f0e8e0", outline=c)
    elif kind == "whistle":
        d.rounded_rectangle([x0 + 4, y0 + 12, x0 + 28, y0 + 20], radius=3, fill="#ece4d0", outline=k)
        d.ellipse([x0 + 12, y0 + 14, x0 + 16, y0 + 18], fill=c)
        d.ellipse([x0 + 20, y0 + 14, x0 + 24, y0 + 18], fill=c)
    elif kind == "chain":
        for i in range(5):
            d.ellipse([x0 + 3 + i * 5, y0 + 4 + i * 5, x0 + 11 + i * 5, y0 + 10 + i * 5], outline=c, width=2)
    elif kind == "horn":
        d.polygon([(x0 + 4, y0 + 24), (x0 + 14, y0 + 8), (x0 + 28, y0 + 4), (x0 + 26, y0 + 12), (x0 + 16, y0 + 16), (x0 + 8, y0 + 28)], fill="#d8c8a0", outline=k)
        d.line([x0 + 9, y0 + 18, x0 + 15, y0 + 22], fill=c, width=3)
    elif kind == "spear":
        d.line([x0 + 4, y0 + 28, x0 + 24, y0 + 8], fill="#7a5a3a", width=3)
        d.polygon([(x0 + 22, y0 + 5), (x0 + 29, y0 + 2), (x0 + 26, y0 + 9)], fill=c, outline=k)
        d.line([x0 + 17, y0 + 10, x0 + 23, y0 + 16], fill=k, width=2)
    elif kind == "ring":
        d.ellipse([x0 + 7, y0 + 9, x0 + 25, y0 + 27], outline="#3a3028", width=4)
        d.ellipse([x0 + 12, y0 + 4, x0 + 20, y0 + 12], fill=c, outline=k)
    elif kind == "bowl":
        d.pieslice([x0 + 4, y0 + 2, x0 + 28, y0 + 26], 0, 180, fill="#a07040", outline=k)
        d.ellipse([x0 + 12, y0 + 11, x0 + 20, y0 + 16], fill="#f07030")
        d.line([x0 + 4, y0 + 14, x0 + 28, y0 + 14], fill=c, width=2)
    elif kind == "beads":
        for i in range(7):
            x, y = 6 + i * 3, 8 + abs(3 - i) * 3
            d.ellipse([x0 + x, y0 + y, x0 + x + 5, y0 + y + 5], fill="#3a3028", outline=c)
    elif kind == "glass":
        d.ellipse([x0 + 5, y0 + 5, x0 + 27, y0 + 27], fill="#6a5a48", outline=c, width=3)
        d.arc([x0 + 9, y0 + 9, x0 + 23, y0 + 23], 200, 280, fill="#e0c090", width=2)
    elif kind == "gauntlet":
        d.rectangle([x0 + 9, y0 + 15, x0 + 23, y0 + 29], fill="#6a6a70", outline=k)
        for x in (9, 13, 17, 21):
            d.rectangle([x0 + x, y0 + 4, x0 + x + 2, y0 + 15], fill="#6a6a70", outline=k)
        d.rectangle([x0 + 9, y0 + 22, x0 + 23, y0 + 24], fill=c)
    elif kind == "flame":
        d.polygon([(x0 + 16, y0 + 3), (x0 + 25, y0 + 18), (x0 + 22, y0 + 28), (x0 + 10, y0 + 28), (x0 + 7, y0 + 18)], fill=c, outline=k)
        d.polygon([(x0 + 16, y0 + 13), (x0 + 20, y0 + 22), (x0 + 16, y0 + 27), (x0 + 12, y0 + 22)], fill="#ffe0a0")
    elif kind == "mattock":
        d.line([x0 + 8, y0 + 29, x0 + 20, y0 + 7], fill="#7a5a3a", width=3)
        d.polygon([(x0 + 10, y0 + 4), (x0 + 28, y0 + 9), (x0 + 27, y0 + 13), (x0 + 12, y0 + 9)], fill=c, outline=k)
    elif kind == "buckler":
        d.ellipse([x0 + 4, y0 + 4, x0 + 28, y0 + 28], fill=c, outline=k, width=2)
        d.line([x0 + 8, y0 + 16, x0 + 24, y0 + 16], fill="#3a2a1a", width=2)
        d.line([x0 + 16, y0 + 8, x0 + 16, y0 + 24], fill="#3a2a1a", width=2)
        d.ellipse([x0 + 13, y0 + 13, x0 + 19, y0 + 19], fill="#9a9aa0", outline=k)
    elif kind == "tooth":
        d.polygon([(x0 + 10, y0 + 5), (x0 + 22, y0 + 5), (x0 + 19, y0 + 18), (x0 + 16, y0 + 29), (x0 + 13, y0 + 18)], fill=c, outline=k)
    elif kind == "coin":
        d.pieslice([x0 + 4, y0 + 4, x0 + 28, y0 + 28], 90, 270, fill=c, outline=k)
        d.pieslice([x0 + 7, y0 + 4, x0 + 31, y0 + 28], 270, 90, fill=shade(c, 0.7), outline=k)
    elif kind == "mask":
        d.ellipse([x0 + 5, y0 + 4, x0 + 27, y0 + 28], fill=c, outline=k)
        d.rectangle([x0 + 16, y0 + 5, x0 + 26, y0 + 27], fill=shade(c, 0.6))
        d.ellipse([x0 + 9, y0 + 11, x0 + 13, y0 + 15], fill=k)
        d.ellipse([x0 + 19, y0 + 11, x0 + 23, y0 + 15], fill=k)
        d.arc([x0 + 10, y0 + 16, x0 + 22, y0 + 24], 20, 160, fill=k, width=2)
    elif kind == "crown_half":
        left = colour == "#e0c050"
        xs = (4, 16) if left else (16, 28)
        d.rectangle([x0 + xs[0], y0 + 16, x0 + xs[1], y0 + 25], fill=c, outline=k)
        for px in range(xs[0], xs[1], 6):
            d.polygon([(x0 + px, y0 + 16), (x0 + px + 3, y0 + 7), (x0 + px + 6, y0 + 16)], fill=c, outline=k)
        d.line([x0 + 16, y0 + 6, x0 + 16, y0 + 27], fill=k, width=2)
    elif kind == "book":
        d.rectangle([x0 + 6, y0 + 5, x0 + 26, y0 + 27], fill=c, outline=k)
        d.rectangle([x0 + 8, y0 + 7, x0 + 24, y0 + 25], outline="#c9a54a")
        d.line([x0 + 6, y0 + 5, x0 + 6, y0 + 27], fill=k, width=3)
    elif kind == "flake":
        for a, b in (((16, 4), (16, 28)), ((5, 10), (27, 22)), ((5, 22), (27, 10))):
            d.line([x0 + a[0], y0 + a[1], x0 + b[0], y0 + b[1]], fill=c, width=3)


# Creatures and town folk: one row of three 32 x 32 frames (idle, walk 1, walk 2).
CREATURES = [
    ("crab", "crab", "#c8643c"),
    ("wight", "figure", "#c8d4d0"),
    ("guardian", "figure", "#7aa0b0"),
    ("king", "king", "#d8e4ec"),
    ("cist", "box", "#8a7a5a"),
    ("seal_stone", "slab", "#9a958a"),
    ("townsfolk", "figure", "#a0784a"),
    ("reeve", "figure", "#5a3a7a"),
    ("hessel", "figure", "#e8e4d4"),
    ("tallow", "figure", "#5a5040"),
    ("quennell", "figure", "#3a5a4a"),
    ("cray", "figure", "#6a3a2a"),
    ("gessop", "figure", "#8a6a9a"),
    ("claimant", "shade", "#2a1a2a"),
    ("amis", "figure", "#3a3a4a"),
    ("pell", "figure", "#8a8460"),
    ("adder", "snake", "#6a6232"),
    ("takers_stone", "standing", "#b8b2a0"),
    ("rat", "rat", "#6a5a4a"),
    ("drowner", "figure", "#5a8a7a"),
    ("reed_guardian", "figure", "#3a6a5a"),
    ("aelfrun", "king", "#8ac0a0"),
    ("hound", "hound", "#6a6258"),
    ("hound_wight", "figure", "#a8a090"),
    ("kennel_guardian", "figure", "#5a4a3a"),
    ("cyneward", "king", "#b09070"),
    ("moth", "moth", "#a09a90"),
    ("marsh_hound", "hound", "#5a6a4a"),
    ("wenna", "shade", "#c8c4d8"),
    ("husk", "figure", "#5a504a"),
    ("hearth_guardian", "figure", "#7a3a22"),
    ("eadric", "king", "#4a4038"),
    ("twin_shade", "shade", "#6a7480"),
    ("mirror_wight", "figure", "#b8c4d0"),
    ("twin_guardian", "figure", "#5a6a7a"),
    ("osred", "king", "#9aa8b8"),
    ("oswy", "king", "#c8b8a0"),
    ("lid_crawler", "rat", "#4a4038"),
    ("courtier", "figure", "#8a7aa0"),
    ("steward_shade", "shade", "#4a3a5a"),
    ("saelred", "king", "#d8d0c0"),
    ("lid", "slab", "#5a4a3a"),
]


def creature(d, x0, y0, kind, colour, frame):
    k = "#141414"
    bob = (0, -1, 1)[frame]
    if kind == "crab":
        d.ellipse([x0 + 8, y0 + 14 + bob, x0 + 24, y0 + 26 + bob], fill=colour, outline=k)
        for s in (-1, 1):
            cx = 16 + s * 10
            d.ellipse([x0 + cx - 3, y0 + 10, x0 + cx + 3, y0 + 16], fill=colour, outline=k)
        for x in (10, 13, 19, 22):
            d.line([x0 + x, y0 + 25 + bob, x0 + x + (2 if frame == 1 else -2), y0 + 29], fill=k)
    elif kind in ("figure", "king"):
        d.ellipse([x0 + 11, y0 + 4 + bob, x0 + 21, y0 + 14 + bob], fill=colour, outline=k)
        d.rectangle([x0 + 10, y0 + 14 + bob, x0 + 22, y0 + 25 + bob], fill=colour, outline=k)
        step = (0, 2, -2)[frame]
        d.line([x0 + 13, y0 + 25, x0 + 13 + step, y0 + 30], fill=k, width=2)
        d.line([x0 + 19, y0 + 25, x0 + 19 - step, y0 + 30], fill=k, width=2)
        if kind == "king":
            d.polygon([(x0 + 10, y0 + 5 + bob), (x0 + 12, y0 + bob), (x0 + 16, y0 + 4 + bob), (x0 + 20, y0 + bob), (x0 + 22, y0 + 5 + bob)], fill="#c9a54a", outline=k)
    elif kind == "shade":
        d.polygon([(x0 + 16, y0 + 2 + bob), (x0 + 25, y0 + 12 + bob), (x0 + 27, y0 + 31), (x0 + 5, y0 + 31), (x0 + 7, y0 + 12 + bob)], fill=colour, outline="#8a6a8a")
        d.ellipse([x0 + 11, y0 + 9 + bob, x0 + 14, y0 + 12 + bob], fill="#e0d0f0")
        d.ellipse([x0 + 18, y0 + 9 + bob, x0 + 21, y0 + 12 + bob], fill="#e0d0f0")
        for i in range(3):
            x = 8 + i * 7 + (frame * 2)
            d.line([x0 + x, y0 + 26, x0 + x - 2, y0 + 31], fill="#5a4a5a")
    elif kind == "rat":
        d.ellipse([x0 + 7, y0 + 16 + bob, x0 + 23, y0 + 26 + bob], fill=colour, outline=k)
        d.ellipse([x0 + 19, y0 + 14 + bob, x0 + 28, y0 + 22 + bob], fill=colour, outline=k)
        d.line([x0 + 7, y0 + 22, x0 + 1, y0 + 18 + (frame - 1) * 2], fill="#c09080", width=2)
        d.point((x0 + 25, y0 + 17 + bob), fill=k)
    elif kind == "hound":
        leg = (0, 2, -2)[frame]
        d.ellipse([x0 + 5, y0 + 13 + bob, x0 + 23, y0 + 23 + bob], fill=colour, outline=k)
        d.ellipse([x0 + 19, y0 + 8 + bob, x0 + 29, y0 + 17 + bob], fill=colour, outline=k)
        d.polygon([(x0 + 21, y0 + 9 + bob), (x0 + 23, y0 + 4 + bob), (x0 + 25, y0 + 9 + bob)], fill=colour, outline=k)
        for x in (8, 19):
            d.line([x0 + x, y0 + 22, x0 + x + leg, y0 + 29], fill=k, width=2)
        d.line([x0 + 5, y0 + 16, x0 + 1, y0 + 11], fill=k, width=2)
        d.point((x0 + 26, y0 + 11 + bob), fill="#e04040")
    elif kind == "moth":
        flap = (0, 4, -2)[frame]
        d.polygon([(x0 + 16, y0 + 16), (x0 + 3, y0 + 8 - flap), (x0 + 5, y0 + 24)], fill=colour, outline=k)
        d.polygon([(x0 + 16, y0 + 16), (x0 + 29, y0 + 8 - flap), (x0 + 27, y0 + 24)], fill=colour, outline=k)
        d.ellipse([x0 + 13, y0 + 10, x0 + 19, y0 + 26], fill="#4a4038", outline=k)
    elif kind == "snake":
        wig = (0, 2, -2)[frame]
        pts = [(x0 + 4, y0 + 24), (x0 + 10, y0 + 20 + wig), (x0 + 16, y0 + 24), (x0 + 22, y0 + 20 - wig), (x0 + 26, y0 + 16)]
        d.line(pts, fill=k, width=6)
        d.line(pts, fill=colour, width=4)
        d.ellipse([x0 + 23, y0 + 12, x0 + 30, y0 + 19], fill=colour, outline=k)
        for i in range(3):
            d.point((x0 + 8 + i * 6, y0 + 22), fill="#2a2414")
    elif kind == "standing":
        d.polygon([(x0 + 10, y0 + 30), (x0 + 9, y0 + 8), (x0 + 13, y0 + 2), (x0 + 20, y0 + 3), (x0 + 23, y0 + 9), (x0 + 22, y0 + 30)], fill=colour, outline=k)
        for i in range(4):
            d.line([x0 + 12, y0 + 10 + i * 4, x0 + 20, y0 + 10 + i * 4], fill="#6a6458")
    elif kind == "box":
        d.rectangle([x0 + 5, y0 + 12, x0 + 27, y0 + 27], fill=colour, outline=k)
        d.rectangle([x0 + 4, y0 + 9, x0 + 28, y0 + 13], fill="#6a5a3a", outline=k)
    elif kind == "slab":
        d.rounded_rectangle([x0 + 6, y0 + 2, x0 + 26, y0 + 30], radius=4, fill=colour, outline=k)
        d.line([x0 + 10, y0 + 10, x0 + 22, y0 + 22], fill=k)
        d.line([x0 + 22, y0 + 10, x0 + 10, y0 + 22], fill=k)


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

    # Icons: each cursed relic also has a clean frame (`<name>_clean`) with a salt-white rim.
    frames = []
    for name, kind, colour in ICONS:
        frames.append((name, kind, colour, None))
    for name, kind, colour in ICONS:
        if name in RELICS:
            frames.append((name + "_clean", kind, colour, "#f4f1e6"))
    icons = Image.new("RGBA", (8 * T, ((len(frames) + 7) // 8) * T), (0, 0, 0, 0))
    d = ImageDraw.Draw(icons)
    for i, (name, kind, colour, ground) in enumerate(frames):
        icon(d, (i % 8) * T, (i // 8) * T, kind, colour, ground)
    icons.save("art-source/bt-icons.png")
    print("icons:", ";".join(f"{n}={i}" for i, (n, *_r) in enumerate(frames)))

    for name, kind, colour in CREATURES:
        sheet = Image.new("RGBA", (3 * T, T), (0, 0, 0, 0))
        d = ImageDraw.Draw(sheet)
        for f in range(3):
            creature(d, f * T, 0, kind, colour, f)
        sheet.save(f"art-source/bt-{name}.png")
    print("creatures:", " ".join(n for n, *_r in CREATURES))


if __name__ == "__main__":
    main()
