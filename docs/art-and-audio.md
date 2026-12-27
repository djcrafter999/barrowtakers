# Barrowtakers: art and audio

The engine takes art as PNG sheets, imported with `npx flagstone art
inspect|tileset|sprite`. Packs as bought go in `art-source/`
(git-ignored); every source and license is listed in `CREDITS.md`; a
repository with paid art stays private. Placeholder art ships with the
scaffold, so M1 to M5 never wait on art; M6 replaces it.

## Style

- **Look:** muted folk downland. Chalk white, wet grass green, salt-marsh
  olive and grey sea light outside; inside barrows, earth browns, damp
  stone grey and bone, with each barrow's own accent (Brinebarrow sea
  blue, Reedbarrow reed green, Houndbarrow rust, Ashbarrow charcoal and
  ember, Twinbarrow silver, the Long Barrow black and old gold). Curse
  colours are the only saturated colours in a barrow, so carriers stand
  out: Leaden grey, Brine blue, Gnawing red, Feeble rust, Wightsworn
  pale green, Whispering violet.
- **Tile size and scale:** 32 x 32, integer zoom 2 by default.
- **Character style:** small top-down figures with readable silhouettes:
  Spade with a long spade, Bell with a hand-bell, Sling with a pouch.
  Wights are pale, thin and stooped; kings are one tile but taller in
  silhouette with a crown or helm outline.
- **UI feel:** parchment panels with iron corners and salt-white text
  highlights; the Ward bar is salt-white, the Wake bar shifts from grey
  (Sleeping) through amber and red to black-red (Wrath).

## Sourcing plan

Look first for free packs under CC0 or CC-BY (credited in
`CREDITS.md`): top-down 32 px village, grassland and dungeon tiles, and
16 or 32 px item icon sets. CC-BY-SA is acceptable only for art, not
code, and needs the share-alike note in `CREDITS.md`. A paid 32 px
top-down "medieval village plus crypt" pack is worth considering if no
free set covers both town and barrow; if bought, the repository stays
private. The six curse icons and the grasping overlay are simple enough
to draw in the project (a small commission is the fallback). Sounds
from CC0 libraries; music from CC-BY composers or a commission.
Placeholder art is replaced in M6.

**What M6 used (the repository is public, so only CC0 and CC-BY(-SA)):**
tiles from the LPC base assets and the Dungeon Crawl 32x32 tiles
(`tools/build-tiles.py`); figures from the Universal LPC Spritesheet
Character Generator, 64 x 64 frames that stand about a tile and a half
tall, with walk, attack (slash), death (hurt) and rise (death backwards)
in four directions (`tools/build-sprites.py`); the small creatures (rat, crab, barrow hound, marsh-hound, moth, Lid
crawler, adder) are drawn in code by `art-scripts/creatures.mjs` (below),
since no free 32 px set has them four-way. Icons are game-icons.net glyphs on a dark iron tile
(`tools/build-icons.py`): the six curse families differ by shape (anvil,
drop, teeth, broken blade, eye, lips) as well as colour, cursed relics
take their family's colour, and a clean twin shares its relic's glyph in
bone with a salt-white rim. Everything is recoloured to the palette
above.

**Art drawn in code.** New art, and art redrawn to replace pack art, is
drawn by scripts in `art-scripts/` with `art-scripts/lib/pixelkit.mjs`
(copied from the `pixel-art` skill of the flagstone-studio plugin, no
dependencies, the same PNG on every run). **One grid for the whole game:
32 px, saved at 1x** (`scaleFor(32, 32)`), so a drawn pixel is the same
size as a pixel of the LPC tiles and figures, which stay. Shapes are
shaded ellipses and lines lit from the top left, outlined in a darker
shade of what they touch, as LPC art is; colours sit in a palette at the
top of each creature, so a variant (the marsh-hound) is a new coat on
the same shapes. Each creature sheet keeps the old layout, 5 x 5 frames
of 32 px (south, west, east, north of idle, step, step, attack, attack,
then two death frames), so its `.sprite.json` and animation names are
unchanged. Render with `node art-scripts/creatures.mjs` into
`data/art-out/`, look, then `npx flagstone art sprite
data/art-out/bt-<name>.png --name bt-<name> --frame 32x32 --force` and
`git checkout` the `.sprite.json`. Any future gap art uses the same grid.

## Asset list

| Asset | Kind (tileset / sprite / icon / effect) | Frames or tiles | Used by | Milestone | Placeholder ok until |
|-------|-----------------------------------------|-----------------|---------|-----------|----------------------|
| Town tiles (cobbles, timber walls, roofs, chapel floor, salt circles) | tileset | about 120 | marrowby | M1 | M6 |
| Downs tiles (chalk road, grass, marsh, standing stones, barrow mounds and mouths) | tileset | about 80 | downs | M1 | M6 |
| Barrow tiles (earth walls, stone floors, grave slabs, earthfall rubble, water, ash) with six accent variants | tileset | about 150 | all barrows | M1 | M6 |
| Player characters, three callings | sprite | 4 directions x walk 4 + attack 3 + death 2, each | players | M2 | M6 |
| Town NPCs (8) | sprite | 4 directions x idle 2 | town | M1-M4 | M6 |
| Wenna (translucent) | sprite | idle 4 | Ashbarrow, Long Barrow | M4 | M6 |
| Critters (crab, rat, hound, moth, shade, crawler) | sprite | 4 directions x walk 4 + attack 2 + death 2 | barrows | M1-M5 | M6 |
| Wights (brine, drowner, hound, husk, mirror, courtier) | sprite | as critters, plus rise 4 | barrows | M1-M5 | M6 |
| Guardians (5) | sprite | as wights | barrows | M1-M5 | M6 |
| Kings (Hrothmund, Aelfrun, Cyneward, Eadric, Osred, Oswy, Saelred) | sprite | as wights, plus Saelred kneel 2 | barrows | M1-M5 | M6 |
| The Claimant | sprite | 4 directions x walk 4 + attack 2 | anywhere | M2 | M6 |
| Adder, marsh-hound | sprite | as critters | downs | M2, M4 | M6 |
| Cist, seal-stone, the Lid | sprite | idle 1 + break 3 | barrows | M1, M5 | M6 |
| Curse family icons (6) and grasping overlay | icon | 7 | status icons, tooltips | M1 | M6 |
| Relic icons (37 cursed, clean twins share the icon with a salt rim) | icon | 37 + rim overlay | items | M1-M5 | M6 |
| Charm, gear and consumable icons | icon | 35 | items | M1-M5 | M6 |
| Skill icons | icon | 12 | hotbar | M2 | M6 |
| Particles | effect | see below | many | M1 (bursts), M6 | M6 |

## Lighting, particles and weather

Lighting and weather are off at launch (design.md, Open questions;
decided in M6). Particles:

| Effect | Look |
|--------|------|
| `fx_curse_<family>` | 2-4 motes that glow and fade in place around the carrier in the family colour; more motes per stack. Other takers also see the family's icon over the name |
| `fx_grave_rise` | brown dust puff from the grave tile, 0.8 s |
| `fx_earthfall` | falling dust curtain across the earthfall band, at sealing and clearing |
| `fx_cleanse` | white salt sparkle rising from the circle, 1.2 s |
| `fx_claimant` | thin grey smoke trail behind the Claimant |
| `fx_seal_break` | stone chips, 0.5 s |
| `fx_wake_stage` | a dark pulse rolling out from the throne room at each stage |

## Audio

| Sound / music | Use | Map or event | Milestone |
|---------------|-----|--------------|-----------|
| Cist break | Wood and stone crack | cist death | M1 (placeholder), M6 |
| Relic pickup | Soft chime plus a low note in the family's tone | pickup of a cursed relic | M6 |
| Curse settles | Short breathy swell | R44 gain line | M6 |
| Curse lifts | Exhale | R44 lose line | M6 |
| Wake stingers (4) | One per stage: a deeper drum and more whispers each time | stage change (R33) | M6 |
| Barrow ambience (4 layers) | Drip and wind; whispers added at Stirring; knocking at Risen; choir drone at Wrath | barrows, by stage | M6 |
| Earthfall | Rumble and rockfall | sealing and clearing | M6 |
| Wight rise | Scrape and groan | grave rise | M6 |
| King's rising | Long horn, cracked | Wrath | M6 |
| Ward warning | Single bell, muffled | R18 | M6 |
| Claimant arrives | Sharp low string and a whisper of the king's name | R19 | M6 |
| Claimant fades | Breath out | R21 fade | M6 |
| Cleansing rite | Hand-bell tolls once per 5 s; salt hiss on completion | rite | M6 |
| Name whisper | A voice says the name, pitched per king | R29 | M6 |
| Fence and shop | Coins | shops:sold | M6 |
| Commission announced | Market bell | R26 | M6 |
| Calling skills (12) | Spade thuds, bells, sling whirs | skills:used | M6 |
| Knocking under the Lid | Three slow knocks | Long Barrow -2 loop; dlg_lid | M6 |
| Music: Marrowby | Fiddle and pipe, cheerful but off-key | marrowby | M6 |
| Music: the Downs | Wind and a slow pipe | downs | M6 |
| Music: barrows | Sparse drone, two variants | barrows (under ambience) | M6 |
| Music: the Laying | Choir resolving to silence | Saelred laid | M6 |

Every sound effect above is in `content/sounds/` (M6, #79), made by
`tools/make-sounds.py`. The twelve calling skills are cued on
`skills:used` in their JSON files; the rest are played by the `curses`
and `barrows` modules where the rule happens (each stage stinger once,
the relic chime only for a cursed relic, the rite bell once per 5 s),
and `tests/audio.test.ts` checks each one in the server's audio log.
Kenney's CC0 packs give the coins, wood, stone and bell impacts; the
bells, whispers, drones, breath, rumble and the cracked horn are
synthesised stand-ins for the Freesound picks, to be swapped for
recordings under the same file names.

Music and ambience (M6, #80) are made by `tools/make-music.py` as
loopable stand-ins: a jig on fiddle with a pipe a quarter-tone sharp for
Marrowby, wind and a slow pipe for the Downs, two sparse drones for the
barrows (alternating by barrow), and a choir that resolves to silence for
the Laying. Each map names its loop in the `music` property. Under it,
the barrows client loops one ambience per Wake stage (`amb_sleeping` to
`amb_wrath`, each the one before plus a layer), cross-fading on a stage
change and going quiet when the player leaves or Saelred is laid; the
server plays `music_laying` once when he is. The CC-BY tracks the plan
named (Kevin MacLeod, Alexander Nakarada) and a recorded choir can
replace these under the same file names.

The UI theme (M6, #81) is CSS only, no art: `modules/curses/theme.ts`
draws the parchment gradient, iron border and corner rivets, and the
relic tooltip reuses the curse family icons from `bt-icons`.
