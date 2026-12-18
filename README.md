# Barrowtakers

Grave-robbing parties loot the barrows of forgotten kings for relics that
carry curses, then pass those curses around the market town of Marrowby
through trade until someone pays to break them. A co-op dungeon
extraction game with a cursed-goods economy, made with Flagstone.

The design is in `docs/design.md`; story, content, milestones, art and
engine notes sit beside it in `docs/`. The backlog is this repository's
issues, grouped by milestone. The game still runs the scaffold's starter
content until the M1 issues replace it.

- `flagstone.config.ts`: settings and modules (the RPG kit: `kitRpg()`).
- `content/`: tilesets, sprites, items, loot tables, NPCs, the elder's
  dialogue and quest, and the maps (`content/maps/town`, `content/maps/forest`).
- `map-scripts/world.ts`: the script that built the maps.
- `scripts/`: the potion.
- `tests/`: scenario tests that play the game headless.

Commands, run in this folder:

```
flagstone validate         check everything
flagstone dev              play it: open the printed URL
flagstone docs             reference for config, content and modules
flagstone map ascii town   look at a map as text
```
