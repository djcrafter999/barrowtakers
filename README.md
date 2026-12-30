# Barrowtakers

Grave-robbing parties loot the barrows of forgotten kings for relics that
carry curses, then pass those curses around the market town of Marrowby
through trade until someone pays to break them. A co-op dungeon
extraction game with a cursed-goods economy, made with Flagstone.

The game is not released yet. The draft [release notes](docs/release-notes.md)
say what the first release will hold.

## Player guide

You are a taker: you rob barrows for a living. Everything you bring out
is cursed, and the longer you hold it the worse things get.

### Your first run

1. Walk with WASD, the arrow keys or a click. Follow the road east to the
   Market Cross and talk to **Old Pell** (`E` beside him). Ask him "Where
   to now?" whenever you are lost.
2. **Reeve Hasket** has you choose a calling, for good: **Spade** fights
   up front, **Bell** heals and later quiets the barrow, **Sling** fights
   from a distance. Then he offers the charter that lets you into barrows.
3. Meet Mother Hessel, Corvin Tallow and Ilberd Quennell, and go back to
   the Reeve.
4. Cross the Downs to **Brinebarrow**, break open a cist, lift a relic
   and walk out by the mouth you came in by.

### Curses

A relic's curse works on you while it is in your bag. More relics of one
family make it stronger, up to three.

| Curse | What it does to you | Charm that wards it |
|-------|---------------------|---------------------|
| Leaden | You walk slower | Lead Pin |
| Brine | Your maximum health is lower | Salt Knot |
| Gnawing | You lose health over time, and it can kill you | Rowan Tooth |
| Feeble | Your attacks are weaker | Iron Nail |
| Wightsworn | The dead go for you first, but you hit harder | Blind Eye |
| Whispering | The barrow wakes faster while you are inside | Wax Plug |

Nan Gessop sells the charms. You wear one at a time, at the neck: it
stops its family's curse and halves what those relics take from your Ward.

Some relics are **grasping**: you cannot drop them or sell them to the
fence. Cleanse them or trade them away.

### Ward

Ward is the bar under your health. Every cursed relic wears it down,
heavier ones faster, in the barrow and in town. It comes back only when
you carry nothing cursed, quickest at the Saltwell chapel. Grave-salt
gives you 25 back at once, but only every 10 minutes.

At nothing, a **Claimant** comes for you. Kill it, or get rid of every
cursed relic and it fades. If it kills you, it takes your heaviest cursed
relic back to the barrow. Other takers can help you fight it, and it
cannot hurt them.

### Wake

The Wake bar at the top of the screen shows how awake the barrow is. It
climbs while anyone is inside, and jumps when you lift a relic or break a
seal-stone. It has five stages:

| Stage | What happens |
|-------|--------------|
| Sleeping | Only what already lives there |
| Stirring | Wights start to rise from the graves |
| Waking | More of them, more often |
| Risen | More again, and the barrow's guardian appears |
| Wrath | The king rises, and falling earth seals the way out for 90 seconds |

If you die inside, every relic in your bag drops where you fell. You wake
in Marrowby and keep everything else.

### Getting rid of a relic

- **Fence it.** Corvin Tallow pays 35% of its value at once.
- **Cleanse it.** Mother Hessel asks 40% of its value. Step onto a free
  salt circle within a minute and stand there until the rite is done;
  leave early and you get the fee back. Ilberd Quennell buys the clean
  relic at full value, and pays half again for the two curses he wants
  that day.
- **Trade it.** Someone else may bear that curse better, or be able to
  cleanse what you can't.

The first time you cleanse most kinds of relic you learn one of a
king's names. Better relics can be cleansed only by takers who know enough
names: 8, then 18, then 28.

### Trading and parties

- Stand beside a taker and press `T` to trade. Both of you must be ready
  and confirm before anything changes hands.
- `/hawk 1 30` offers the relic in bag slot 1 to everyone for 30
  groats. You can do it once a minute.
- `/commissions` shows the two curses Quennell wants today.
- `/curses:help` repeats this in the game.
- Press `P` to invite takers to your party by name, up to five in all. A
  party shares one copy of a barrow.

### Keys

| Key | Opens or does |
|-----|---------------|
| WASD, arrows or click | Walk |
| `E` | Talk to someone beside you |
| `1`-`9` | Use a skill on the hotbar |
| `I`, `C`, `K` | Bag, equipment, skill book |
| `L` | Quest log |
| `P` | Party |
| `T` | Trade |
| `O` | Sound settings |

Click a creature, cist or seal-stone to attack it, and `Escape` to stop.
`Escape` closes an open window first, the newest one before the others.

## For developers

The design is in `docs/design.md`; story, content, milestones, art and
engine notes sit beside it in `docs/`. The backlog is this repository's
issues, grouped by milestone. How to work on the game is in `CLAUDE.md`
and `AUTHORING.md`.

- `flagstone.config.ts`: settings and modules.
- `modules/`: the game's own modules (`curses`, `barrows`, `callings`,
  `tips`).
- `content/`: maps, tilesets, sprites, items, NPCs, dialogue, quests,
  shops, skills and sounds.
- `map-scripts/`: the scripts that build the maps.
- `scripts/`: the scripts that content calls.
- `tests/`: scenario tests that play the game headless.

Commands, run in this folder (Node version in `.nvmrc`):

```
npm ci                             install, once
npx flagstone dev                  play it: open the printed URL
npx flagstone validate             check everything
npx flagstone test                 run the scenario tests
npx flagstone docs                 reference for config, content and modules
npx flagstone map ascii marrowby   look at a map as text
```
