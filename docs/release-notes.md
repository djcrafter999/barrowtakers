# Barrowtakers release notes

> **Draft. Not released.** These notes are for the launch release, which
> has no version number or date yet. They describe the game on `main` on
> 2026-12-25. Go through "Before release" at the end, then remove it and
> this note.

## Launch release (version and date to be set)

Barrowtakers is a co-op dungeon extraction game in the browser. You and
up to four friends break into the barrows of forgotten kings, carry out
relics that are worth a lot and cursed to match, and get out before the
barrow wakes. Back in the market town of Marrowby you decide who ends up
holding the curse.

New here? Start with the [player guide](../README.md#player-guide).

### What is in the game

- **Six barrows** on the Saltmarsh Downs: Brinebarrow, Reedbarrow,
  Houndbarrow, Ashbarrow, Twinbarrow and the Long Barrow. Each party gets
  its own copy.
- **A barrow that wakes.** The Wake bar climbs while you are inside, and
  faster when you lift relics or break seal-stones. At the top the king
  rises and the way out is sealed for 90 seconds.
- **37 cursed relics in six curse families:** Leaden, Brine, Gnawing,
  Feeble, Wightsworn and Whispering.
- **Ward and the Claimant.** Cursed relics wear your Ward down wherever
  you go. When it runs out, a Claimant comes for you, even in town.
  Anyone can help you fight it.
- **Three ways to be rid of a relic:** sell it to the fence for 35% of
  its value, pay 40% to have it cleansed and sell it clean at full value,
  or trade it to another taker.
- **A market that changes.** Every two hours of server time the
  antiquarian picks two curse families and pays half again for relics of
  those families, once cleansed.
- **Three callings** with four skills each: Spade (front line), Bell
  (support, and the one who can quiet a barrow) and Sling (ranged).
  Levels go up to 15.
- **A story in three acts,** from your first charter to the king under
  the Lid: 25 quests, two endings, and three contracts you can repeat.
- **Things to do afterwards:** waking the kings for their regalia, a
  catalogue of all 37 relics, and two titles to earn.
- **Help for new takers.** Short tips explain the Wake bar, curses and
  Ward the first time you meet them, and Old Pell at the Market Cross
  tells you where to go next.

Players cannot hurt each other. There is no support for phones, touch
screens or gamepads.

### Known issues

- **Double clicks in conversations count twice.** The second click can
  answer the next page before you have read it. Two choices cannot be
  undone: your calling, and what you do about the Reeve's secret. Click
  once and wait for the page to change.
  ([#215](https://github.com/djcrafter999/barrowtakers/issues/215))
- **The game may stutter when it is very busy.** In a 30-minute test with
  60 bots, one minute went slightly over our limit for a smooth game.
  ([#218](https://github.com/djcrafter999/barrowtakers/issues/218))
- **Two commands have long names:** `/curses:hawk` offers a relic to
  everyone and `/curses:commissions` shows today's two curse families.
  `/curses:help` explains selling to other takers.
- **Titles show only as a gold name,** without the title's words.
- **Attacks, deaths and the rising dead are not animated yet.**
  ([#181](https://github.com/djcrafter999/barrowtakers/issues/181))
- **The music and some sounds are stand-ins** made for this version.
  ([#182](https://github.com/djcrafter999/barrowtakers/issues/182))

### Balance is a first guess

We set XP, prices and the first ten minutes with bots and simulations.
No real players have tested them yet, so expect changes. Tell us where
it feels too fast, too slow, too dear or too cheap.

### Credits

The sources and licenses of all art, sound and music are in
[CREDITS.md](../CREDITS.md).

## Before release

For the team, not for players. Remove this section when releasing.

- [ ] Jacob says yes to the release, its version and its date (#93).
- [ ] The server is up, and its address is in these notes and in the
      README (#89).
- [ ] The open playtest has been held (#92). Rewrite "Balance is a first
      guess" with what it showed.
- [ ] PR #217 (a slower Wake) is merged or closed. These notes and the
      player guide give no Wake speeds, so neither needs a change to stay
      true. If it merges, "Balance is a first guess" should name barrow
      run length and the Wake too.
- [ ] Known issues still match the open issues: #181, #182, #215, #218,
      and the command names and titles in `docs/engine-notes.md`.
- [ ] Every number above still matches `docs/design.md` and `content/`.
