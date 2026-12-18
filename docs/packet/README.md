# Barrowtakers: development packet

A complete plan for building **Barrowtakers** with the Flagstone engine.
It was made in the Game Studio project, round 2026-12-v1.1.1-r5, and
targets Flagstone **v1.1.1**.

> Grave-robbing parties loot the barrows of forgotten kings for relics that carry curses, then pass those curses around the market town of Marrowby through trade until someone pays to break them, and every curse broken whispers a dead king's name.

## How to use this packet

1. Create a GitHub repository for the game (private if it will hold paid
   art) and a new Claude Code project with that repository attached. Use
   an environment whose network allows `registry.npmjs.org`.
2. Paste `PROJECT-INSTRUCTIONS.md` into the new project's instructions.
3. Drag this packet into the project: the `barrowtakers.zip`, or the
   single file `barrowtakers-packet.md` if zips are awkward. Both hold the
   same thing.
4. Send the first message: **"Start from KICKOFF.md in the packet."**

## What's inside

| File | What it is | Where it ends up in the game repo |
|------|------------|-----------------------------------|
| `README.md` | This page | `docs/packet/README.md` |
| `PROJECT-INSTRUCTIONS.md` | Text for the new project's instructions | (pasted, not committed) |
| `KICKOFF.md` | The first task for the game project's Claude | `docs/packet/KICKOFF.md` |
| `design.md` | What the game is: pitch, rules, systems, maps, modules | `docs/design.md` (replaces the scaffold's) |
| `story.md` | World, characters, plot, quests, dialogue beats | `docs/story.md` |
| `content.md` | Every map, NPC, item, skill, quest and shop, with ids | `docs/content.md` |
| `milestones.md` | Milestones from first playable to launch | `docs/milestones.md` |
| `backlog.md` | Issues to open, grouped by milestone | GitHub issues |
| `art-and-audio.md` | Style guide and asset list with licensing | `docs/art-and-audio.md` |
| `engine-notes.md` | Engine version, modules, config, gaps | `docs/engine-notes.md` |

## At a glance

- **Genre and tone:** co-op dungeon extraction with a cursed-goods
  economy; wry folk horror (salt, bells, bad bargains, dead kings who
  are not quite done).
- **Players per world:** 20-60 online, sharing the market town of
  Marrowby and the Saltmarsh Downs; parties of 1-5 in private barrow
  instances.
- **Modules:** stats, flags, inventory, combat, npc, chat, quests,
  shops, dialogue, skills, trade, parties, instances, particles, audio
  (15 of 20). Off: guilds, pvp, building, lighting, weather. Plus three
  game-local modules: `curses`, `barrows`, `callings`.
- **Milestones:** 7, from first playable (one barrow, five cursed relics,
  the fence and the cleanser, on placeholder art) to launch.
- **Scope:** medium. 3 callings, 12 calling skills, 6 curse families,
  6 barrows on 6 maps plus town and downs, 37 cursed relics with clean
  twins, 35 monsters and objects (7 of them kings), 3 acts with 19 main
  quests, 6 side quests and 3 repeatable contracts, 93 backlog issues.

## How it differs from nearby games

Round 6's Gloam Market also has a dungeon feeding a player market, but
there the market's stall prices are the point. In Barrowtakers there are
no player stalls at all: the loot itself fights back. Every relic drains
the carrier's Ward and curses them while held, and the only way to cash
in fully is a cleansing rite that newcomers cannot perform. The market is
people handing curses to each other through the trade window, at prices
that reflect how much the curse hurts the buyer.
