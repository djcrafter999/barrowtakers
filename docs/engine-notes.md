# Barrowtakers: engine notes

How this game sits on the engine. Config is described in words and
tables; the game project writes it.

- **Targets:** Flagstone v1.6.0, checked 2027-01-02 (the packet was written for v1.1.1; see
  "Engine changes since the packet" below)
- **Packet made:** 2026-12-16, Game Studio round 2026-12-v1.1.1-r5
  (engine brief rebuilt from repository commit `03eac82`)

## Engine changes since the packet

Checked against the engine CHANGELOG and the published 1.2.0 packages on
2026-12-18. Nothing in 1.1.2, 1.1.3 or 1.2.0 breaks the plan.

- **1.1.3, `npc`:** an NPC's `onThink` now runs every think, also while
  chasing, returning or fleeing. `king_think`, `twins_think`,
  `saelred_think` and `claimant_think` rely on this and need no
  workaround.
- **1.1.3, `npc`:** NPCs never step onto portal tiles. Wights and
  Claimants cannot follow a player out through a barrow mouth or a town
  gate. That suits the design (a Claimant spawns again near its carrier
  on the next map, R19).
- **1.1.3, `combat`:** walking away from a selected target no longer
  snaps back to it, which matters for fleeing a Claimant.
- **1.2.0:** `flagstone capture <script>` drives the real browser client
  plus bots and saves PNGs, GIFs and videos, failing on a failed check.
  Use it for playtest evidence on map, UI and M6 PRs.
- **1.2.0, `building` and `guilds`:** guild plots. Both modules stay off.
- **1.2.2:** fixes flagstone-engine#18 to flagstone-engine#23, all
  found here. flagstone-engine#18 and flagstone-engine#19 are checked in
  `tests/engine.test.ts`.
- **1.3.0:** walks round one bystander again. 1.2.2 stopped a long walk for
  good there, so the game skipped it. `tests/engine.test.ts` ("one
  bystander on the path") checks it.
- **1.3.0, saves:** a save writes only what changed, and two ways to lose
  saved map data are fixed. Existing saves load as before.

### 1.4.0

Read in full on 2026-12-27, against the changelog and the installed
packages. No database migration; a save made on 1.3.0 loads as it did on
1.3.0.

- **A double click in a conversation answers once** (`dialogue`,
  [barrowtakers#215](https://github.com/djcrafter999/barrowtakers/issues/215)).
  The server refuses an answer to a page no longer shown (`not_shown`) when
  the click carries the page's `turn`, as the engine's window does; a bot
  that sends no `turn` still answers whatever is open. The window also
  ignores the second click of a double click for 500 ms after a page
  appears. Checked with real clicks in Chromium and in `tests/engine.test.ts`.
- **Stand-ins that ended:**

| Engine issue | What the game uses now |
|---|---|
| [#25](https://github.com/djcrafter999/flagstone-engine/issues/25) | `respawn.resources: { ward: 'keep' }` (R4). The curses module still sets Ward 50 after the Claimant's kill (R20). |
| [#26](https://github.com/djcrafter999/flagstone-engine/issues/26) | `respawn: false` on every barrow spawner. `corpseMs` in the `cist_*` NPCs' content: a broken cist is gone after 1 s. |
| [#27](https://github.com/djcrafter999/flagstone-engine/issues/27) | `ctx.guard(DropIntent, ...)` refuses to drop a Grasping relic (R13). It never leaves the bag. |
| [#28](https://github.com/djcrafter999/flagstone-engine/issues/28) | Hush has its cost and cooldown in content; `requires` refuses it outside a barrow before the cast, and `refusals` holds the lines (R36). They float over the taker, not in the chat. |
| [#29](https://github.com/djcrafter999/flagstone-engine/issues/29) | `npc.spawn(..., { level })` for the Claimant (R19); no "Level N!" floats over it. |
| [#30](https://github.com/djcrafter999/flagstone-engine/issues/30) | `inventory.replace` puts the clean twin in the relic's slot (R27). |
| [#8](https://github.com/djcrafter999/flagstone-engine/issues/8), in part | `aliases` give `/hawk` and `/commissions`; the long names still work. |

- **Login memory:** `Dockerfile` and `deploy/barrowtakers.service` set
  `MALLOC_MMAP_THRESHOLD_=1048576`, as the changelog asks of existing games.
- **Walkers in a crowd** no longer wait for each other for good. The game had
  no stand-in for it.
- **Not used:** containers, plots, `ctx.savedStore`, `ctx.character`, and
  `audio.play`'s `instance` (see "Sounds in one party's copy of a barrow").

### 1.5.0

Never shipped in this game on its own: it went from 1.4.0 to 1.6.0. Read in
full on 2026-12-30, against the changelog and the installed packages.

- **The database is migrated when the server starts** (schema 2 to 3:
  character IDs are never used again). 1.4.0 can't use it afterwards, so back
  it up first (`npx flagstone db backup`). A save made on 1.4.0 (three
  takers, relics, quests, name flags, a market day) loads with nothing lost.
- **Health, focus and Ward come back as they were** (`stats`,
  [barrowtakers#229](https://github.com/djcrafter999/barrowtakers/issues/229)),
  because `modules/callings` adds its bonus in `onPlayerEnter`. Checked in
  `tests/engine.test.ts`.
- **A sound at an entity the client doesn't have is silent** (`audio`). The
  Claimant's arrival was one: a sound sent to named players leaves before the
  tick's changes, so the client did not have the Claimant yet. It is played at
  the Claimant's tile now (`tests/engine.test.ts`). The game's other sounds are
  at tiles, at the taker's own character or not positional.
- **Escape closes the newest open window** (`client`), so the cleansing panel
  no longer binds it. A tip and the combat target get Escape once no window
  is open.
- **Enter presses a focused button**
  ([barrowtakers#235](https://github.com/djcrafter999/barrowtakers/issues/235)),
  a relic's row in the cleansing panel included. Checked in Chromium.
- **The page's title and login heading are the game's name**
  ([barrowtakers#225](https://github.com/djcrafter999/barrowtakers/issues/225)).
- **Map look-ups no longer slow down with every open map**
  ([barrowtakers#218](https://github.com/djcrafter999/barrowtakers/issues/218)):
  the issue's repro takes 2.5 µs a look-up with 28 maps on 1.4.0 and under
  0.1 µs on 1.5.0. The load test ran again on 1.6.0 (Performance budget,
  below).
- **Phones use their real width.** At 390 px the Wake bar covered the health
  bar, and the tips covered it too. The Wake bar now sits beside it
  (`modules/barrows/client.ts`) and tips go under the bars
  (`modules/tips/client.ts`).
- **No change here:** the default `mana` (the game has its own `resources`),
  the order of effect layers (only `curses:signs` draws in the `screen` slot,
  and its parts don't overlap), the restore steps (the repository has no copy
  of them), `minTiles` (the default keeps the zoom).

### 1.6.0

Read in full on 2027-01-02, against the changelog and the installed packages.
No migration of its own. Checked in Chromium at 1280 and 390 px.

- **Stand-ins that ended:**

| Issue | What the game uses now |
|---|---|
| [barrowtakers#224](https://github.com/djcrafter999/barrowtakers/issues/224) | `showTime: false` in each `curse_*` status. |
| [flagstone-engine#31](https://github.com/djcrafter999/flagstone-engine/issues/31) | `Decoration.label`: a titled taker's tag says "ann, Layer of Kings". |
| none | The cleansing panel no longer asks for the keyboard focus: every window takes it when it opens, and not its first button. |

- **Names of things on one tile stack**
  ([barrowtakers#228](https://github.com/djcrafter999/barrowtakers/issues/228)),
  and **1 to 9 answer in a conversation** without firing the hotbar
  ([barrowtakers#226](https://github.com/djcrafter999/barrowtakers/issues/226)).
- **Text above the darkness**
  ([barrowtakers#234](https://github.com/djcrafter999/barrowtakers/issues/234)):
  `mapText` is names 12, floating text 13 and `aboveDark: 'own'`, so the
  target's name, bar and ring can be read outside the lantern. `'all'` would
  also name everything that stands in the dark, so it is not used. The curse
  signs take the size of names from `ctx.mapText`.
- **Less motion:** for players who ask for it the engine draws only `essential`
  particles. The curse motes and the Claimant's smoke are (`tests/signs.test.ts`);
  the bursts only go with something that is also shown or said.
- **Window buttons on touch screens** stay on (`windowButtons` is the default).
  The Wake bar is now in the engine's top right dock there, below the buttons
  and above the quest tracker. The chat no longer covers open windows.
- **No change here:** `validate` has no TW1080 warning, no script relied on
  `teleport` saying "ok" wrongly, and none of the HUD panels had a class of
  its own.
- **Not used:** `uiTextScale`, `showLevel`, `respawnAt`, `holdWalking`, quest
  `tracker`, bots with delay.

## Modules

| Module | On? | Config that matters (in words) | Why |
|--------|-----|--------------------------------|-----|
| stats | Yes | Attributes might, nerve, wit (start 5, +1 per level). Resources: health (base 60, +10 per level, +4 per might, regen 1/s, public), focus (base 40, +3 per level, +3 per wit, regen 3/s), ward (base 100, +0 per level, +2 per nerve, regen 0, not public). Derived attack (base 4, +1.5 per level, +1 per might, +0.5 per wit) and defense (base 2, +1 per level, +0.5 per nerve). Max level 15. `xpCurve` is the game's own table (design.md, Stats). | R3; Ward is a resource so `stats:depleted` and the HUD bar come free. |
| flags | Yes | Defaults. | calling, charter_tier, name flags and name_rank, cat_ flags, ending flags, laid_saelred. |
| inventory | Yes | Currency named groats. Bag 20. Equip slots head, chest, feet, main_hand, off_hand, neck. Ownership 30 s; decay 10 minutes (so relics dropped on death last, R38). Pickup range 1. | Relics, charms, gear. |
| combat | Yes | Swing 1.5 s; range 1 (Sling players re-armed at 5 by the callings module); no regen in combat; respawn at the Lychgate (Marrowby) after 5 s, full restore but Ward, which is kept. | R4; the curses module adds the Claimant's combat rule. |
| npc | Yes | Factions: `barrow` and `wild` hostile to players; `town` and `objects` hostile to nobody (objects attackable). Think every 500 ms. Corpses 3 s, cists 1 s (their content's `corpseMs`). | Creatures, cists, seal-stones, town. |
| chat | Yes | Defaults (local 12, global on, whisper on). | Market talk, `/hawk`, system lines. |
| quests | Yes | Defaults. | Three acts, side quests, contracts. |
| shops | Yes | Range 2, buy-back 6; per-shop sell rates in content (Tallow 0.35, Quennell 1.0, Cray 0.5). | Fence, antiquarian, charms, tonics, smith. |
| dialogue | Yes | Defaults, with conditions and actions registered by the game-local modules. | Callings, cleansing, the Laying. |
| skills | Yes | No starting skills (callings teach them). Hotbar 9. Global cooldown 500 ms. Power stat attack. Default skill damage formula. | Calling and monster skills; curse statuses. |
| trade | Yes | Defaults (range 3, 12 slots). | The cursed-goods market (R42). |
| parties | Yes | Max 5; share range 12; XP full; loot round robin. | Barrow parties. |
| guilds | No | Off in the kit's overrides. | A party-and-market game. |
| pvp | No | Off. | Co-op only. |
| instances | Yes | Empty lifetime 5 minutes; max 30 instances per map. | perParty barrows (R31). |
| building | No | Off. | Nothing is built. |
| lighting | Yes (decided in M6, #82) | `defaultMap: 'none'` (no day cycle); each barrow map sets a dark `lighting` ambient. Added after audio. | Dark barrows; every taker carries a lantern inside (the barrows module), so their curse aura stays lit. |
| particles | Yes | Max 2,000. Added after the kit. | Curse auras, grave dust, earthfall. |
| weather | No | Not added. | Barrows are underground; the Downs are fine without. |
| audio | Yes | Music volume 0.4; default cross-fade. Added after the kit. | Wake ambience and stingers. |

Start from **kit-rpg** with guilds, pvp and building turned off in its
overrides, then add particles, audio and lighting after the kit, then the three
game-local modules. Overrides replace a module's config whole, so write
each overridden module's full config.

## Game-local modules

| Id | What it does | Depends on | Milestone |
|----|--------------|------------|-----------|
| `callings` | Calling choice (dialogue action `choose_calling`, condition `has_calling`), the `calling` flag, starting kits, stat bonuses re-applied on entry, Sling range, skills learned at levels 1, 3, 6, 10; titles ("Layer of Kings", "Keeper of the Catalogue") from flags onto the observed `callings:title` component, which colours the name tag. | stats, flags, inventory, combat, skills, dialogue | M2 |
| `curses` | Curse evaluation and statuses; Leaden walking time; Wightsworn retargeting; Ward drain, regen and warning; the Claimant (spawn, combat rule, fade, outcomes, logout); grave-salt; Grasping return; cleansing panel and rite; names and name-rank; market days, commissions and the sale bonus; `/hawk` and `/commissions`; custom quest objectives (`sold_to_fence`, `cleansed`, `cleansed_item`, `cleansed_commissioned`, `sold_family_clean`, `claim_survived`, `claimant_helped`); the Ward HUD widget and the cleansing panel; key-value store for commissions. | stats, flags, inventory, combat, npc, skills, shops, trade, dialogue, quests, chat, particles | M1 (core), M2, M3 |
| `barrows` | Wake per instance and its sources; stages; rising from graves; guardians; Wrath with king and earthfall (tile override layer); king death; party scaling; death drops; run summary and the `carried_out` event; charter check at mouths; Hush; the Laying window for Saelred (with `lay_saelred`); custom objectives `carry_out`, `carry_out_risen`, `laid_saelred`; the Wake HUD widget; key-value store keyed by instance. | stats, npc, combat, inventory, instances, parties, flags, quests, chat, audio, particles | M1 (core), M2, M3, M5 |
| `tips` | First-run tips until First Lift is done; saves nothing. | inventory, quests, callings, curses, barrows | M7 |

## Hooks and scripts

- **Formula hooks:** the stats module's `xpCurve` is the game's own
  table since the M7 pacing pass (#85, `flagstone.config.ts`).
- **Combat rules:** the curses module adds one rule: a Claimant may
  attack only its own carrier. Players still cannot attack players.
- **Skill script effects:** `hush`, `passing_bell`, `claim_touch`,
  `twin_swap`. `can_hush` is Hush's `requires`.
- **NPC scripts:** `king_think`, `twins_think`, `saelred_think`,
  `claimant_think`, `shade_pair` (on spawn), `seal_broken` (on death).
- **Item scripts:** `use_grave_salt`.
- **Dialogue actions and conditions:** `choose_calling`, `has_calling`,
  `begin_cleansing`, `ward_test`, `lay_saelred`, `name_rank_at_least`,
  `knows_saelred`, `saelred_kneeling`, `at_the_lid`.
- **Instance policies:** the engine's `perParty` on every barrow map,
  `shared` on Marrowby and the Downs. No custom policy.
- **Map properties:** `barrow` on each barrow map (tier, king,
  guardian, guardian spot, throne spot, earthfall tiles, rising wight),
  claimed by the barrows module. `music` per map.
- **Tile properties:** `saltwell` and `saltwell_circle` tags in Marrowby;
  `marsh` (move cost 1.5), `water` (2), `ash` (1.25) tags.
- **Triggers:** `pell_mark`, `wenna_shrine`, `lid_reached`,
  `throne_<barrow>`.
- **Events used:** inventory `itemAdded`, `itemRemoved`,
  `equipmentChanged`, `pickedUp`; trade `trade:completed`; shops
  `shops:sold`; combat `combat:died`; npc `npc:spawned`, `npc:killed`;
  stats `stats:depleted`; instances `instances:opened`,
  `instances:closed`.
- **Admin commands relied on:** `instances:list`, `instances:close`,
  `quests:start|complete|reset`, `flags:set`, `stats:set` (Ward for
  tests), `inventory:give`, and the game's own: `barrows:wake <instance>
  <value>`, `curses:market roll` (new market day), `curses:claim
  <player>` (testing).

## Performance budget

- **Players:** 20-60 online. The engine's own budget (100 players and
  1,000 NPCs on 2 cores, tick p99 26-44 ms against 50 ms) was measured on
  one shared map without parties. Barrowtakers opens a map per party, which
  costs more: use the load test's numbers below.
- **NPCs:** the load test had at most 957 alive (900-957 over three runs),
  usually 700-850. That is close to the 1,000 it may reach, and more than
  the 525 estimated before it: a barrow's copy keeps its NPCs for 5 minutes
  after the party leaves, so 23-31 maps are open at once, and the eight that
  are always open (the town, the Downs and one unvisited copy of each barrow)
  hold about 200. The levers are `emptyLifetimeMs` and the rising caps (R34).
- **Instances:** at most 30 per barrow map; released 5 minutes after
  empty.
- **Per-second work:** Ward drain for each online player and Wake for
  each barrow instance are one small update each per second; Wightsworn
  retargeting runs every 500 ms only in instances with a Wightsworn
  carrier.
- **Particles:** curse auras are 2-4 motes per family per carrier; under
  2,000 in a five-player Wrath fight (checked in M6).
- **Load test (M7, #88):** 60 bots in 15 parties of four, level 14 in tier
  3 gear, walk from Marrowby to all six barrows, break, fight, lift, turn at
  Waking, Risen or Wrath, then sell and cleanse in town. They see and send
  only what a client does (`tests/load.ts`). **They are bots, not players.**
  - *Simulated, 30 minutes* (`LOAD_MINUTES=30 npx flagstone test load.test`,
    run alone): the worst minute's tick p99 was 31 ms, at most 957 NPCs, no
    errors. The suite plays the first 10 minutes and checks NPCs and errors
    only, because tick times depend on what else the machine does.
  - *A real server, 30 minutes* (`npx flagstone build`, then `node
    tests/load-server.ts`; local only): `flagstone start` on 2 CPUs, the bots
    on 2 others over WebSockets. The budget is 50 ms a tick.

    | | 1.3.0 (#88, #219; 3 runs) | 1.6.0 (2027-01-02, 1 run) |
    |---|---|---|
    | Worst minute's tick p99 | 55.9, 41.7 and 37.7 ms | 20.2 ms |
    | Minutes over the budget | 1, 0 and 0 | 0 |
    | Tick p50 from minute 7 on | about 9 ms | 4.5-7.9 ms |
    | Slowest single tick | not noted | 43.7 ms |
    | CPU, mean and busiest minute | 24% and 30% of one core | 15% and 21% |
    | Memory at most | 290 MB | 302 MB |
    | Sent to all 60, mean and busiest minute | 0.84 and 1.8 Mbit/s | 0.84 and 1.8 Mbit/s |
    | Errors, lost connections | 0 | 0 |

    Bandwidth is without TCP, TLS or the first download of the game.
  - *Machine:* a cloud container with 4 virtual CPUs (Intel Xeon, 2.1 GHz for
    1.3.0, 2.3 GHz for 1.6.0), 16 GB, Node 26.14. A rented server will
    differ: run it there again. The tick loop runs on one core, so a fast
    core matters more than many.
  - *How much of that is the engine:* 1.4.0 and 1.6.0 on the same machine, 12
    simulated minutes each: worst minute's p99 20.6 to 12.7 ms, p50 in the
    last minute 5.0 to 3.7 ms. So the upgrade took about 40% off the worst
    minute there. What is left of the gap in the table is the machine, #219
    in the older runs, or differences between runs.
  - *Where the slow ticks came from:* up to 1.4.0 the engine's party frames
    looked up every party member once per open map twice a second, and each
    look-up sorted the list of maps: more than half of those ticks
    ([#218](https://github.com/djcrafter999/barrowtakers/issues/218)). Fixed
    in 1.5.0.
  - *The game's own share* ([#219](https://github.com/djcrafter999/barrowtakers/issues/219)):
    the barrows module now parses a map's `barrow` property once, not several
    times a tick. The same simulated 30 minutes, before and after on one
    machine: mean tick p50 6.3 to 5.5 ms, mean p99 25.5 to 24.4 ms, and every
    taker did the same. `curses:ward` still does its second's work on one
    tick: 1.4 ms for 60 takers on 1.6.0 against 2.5 ms on 1.4.0, in the same
    two simulated runs (3.7 ms in #88, on the older machine).

## Engine gaps

### Open engine issues

One line per open engine issue and what in the game waits on it. All checked on 1.6.0: it fixes only the parts named here. Each stand-in is marked `// ENGINE-GAP: <link>` (`grep -rn "ENGINE-GAP" scripts modules map-scripts tools`). An entry with only an issue of this repository has been reported to the engine: ask the flagstone-engine project where it stands.

- [barrowtakers#236](https://github.com/djcrafter999/barrowtakers/issues/236) windows used from the keyboard: nothing stands in. Open: bag, equipment and hotbar slots can't be focused, and no key picks a target or lifts an item. The rest is fixed in 1.5.0 and 1.6.0.
- [#24](https://github.com/djcrafter999/flagstone-engine/issues/24) walking speed: Leaden writes `Movement.speedMs`.
- [#32](https://github.com/djcrafter999/flagstone-engine/issues/32) a forced quest finish for captures: late-act dialogue shots in PRs.
- [#33](https://github.com/djcrafter999/flagstone-engine/issues/33) one-shot animations: attack, death and rise frames ([barrowtakers#181](https://github.com/djcrafter999/barrowtakers/issues/181)).
- [#34](https://github.com/djcrafter999/flagstone-engine/issues/34) an item tooltip hook: the relic card drawn on `mouseover`.
- [#35](https://github.com/djcrafter999/flagstone-engine/issues/35) emissive particles: nothing yet (carriers always hold a lantern).
- [#8](https://github.com/djcrafter999/flagstone-engine/issues/8) a game's own help page: `/curses:help` shows the market page, because `help` cannot be an alias and `/help` prints one line per command.
- [#16](https://github.com/djcrafter999/flagstone-engine/issues/16) themeable windows and slots: `modules/curses/theme.ts` overrides with `!important`.
- [#10](https://github.com/djcrafter999/flagstone-engine/issues/10) capture hovers, and clicks on something that is not in a window (1.6.0 has `c.player.button` for windows): tooltip shots taken with `tools/shoot-tooltips.cjs`, first-run tips with `tools/shoot-onboarding.cjs`.

### Known engine bugs

Bugs get no workaround in the game. Each line stays until the fix ships.

- **1.6.0, `ui` and `chat`: a new player on a phone can't create a character.** On the character page after login, the chat lies over the name field and the Create button, so taps don't reach them. It depends on the screen's height: covered up to 660 px, free from 720 px, at 320, 360 and 390 px wide. Fails at 320x568, 360x640 and 390x664, works at 360x740 and 390x844 (checked 2027-01-02 on `flagstone start`). Reported to the engine. To check a new version: make an account and a character at those sizes, by tapping only.

### Sounds in one party's copy of a barrow

- **Since 1.2.2 (still so in 1.6.0 without `instance`):** `audio.play` at a point without `to`
  reaches every copy of a map, so a barrow's sounds would be heard by
  other parties. The barrows module passes its own instance's players as
  `to`, which `tests/engine.test.ts` checks.

### Changing a player's walking time

- **Needed for:** Leaden (R7), M1.
- **Finding (1.2.0):** a module's server part gets `world`, and the sim
  reads `Movement.speedMs` at every step (`ticksFor(speedMs x moveCost)`).
  The server sets it from `player.speedMs` when a character is spawned,
  so the curses module sets it from that base and the Leaden stacks, and
  sets it again in `onPlayerArrive` (each map change spawns the
  character anew). This is writing a core component rather than a
  documented API; the engine issue below asks for one.
- **M1 result:** works. The R7 scenario measures a 20% longer walk per
  stack and checks it again after a map change and a sale.
- **Fallback if that misbehaves:** Leaden applies a short
  `prevents move` pulse (0.2 s every 1 s per stack) for a similar feel,
  and the R7 test checks average tiles per second instead.
- **Engine issue:** [flagstone-engine#24](https://github.com/djcrafter999/flagstone-engine/issues/24), filed 2026-12-20 from the draft "core: let modules change an entity's walking
  speed". Movement time per tile (`speedMs`) is set for NPCs in content,
  but games want slows, hastes and encumbrance for players too. A
  documented way for a module or a status modifier to change an
  entity's walking time (for example a `moveSpeed` stat that movement
  reads) would cover snares, curses and mounts.

### No per-item data

- **Needed for:** nothing blocking. The design keeps every copy of a
  relic identical (design.md, Out of scope), and cleansing swaps the
  item id for its clean twin.
- **Workaround in the game:** cursed and clean twins as separate item
  ids.
- **Engine issue draft:** none needed now (the brief lists "no random
  affixes" as a known limit).

### Shared party state

- **Needed for:** Wake per instance and run summaries.
- **Workaround in the game:** the barrows module keeps them in its
  key-value store keyed by instance. Quests stay per character.
- **Engine issue draft:** none needed now (already in the brief's known
  gaps).

### Server knows what the client sees

- **Needed for:** nothing. The game's horror is pressure (Wake, Ward,
  the Claimant), not hidden information, so the engine sending every
  nearby entity regardless of darkness does not matter.
- **Engine issue draft:** none.

### Captures cannot reach late-act dialogue

- **Needed for:** screenshots of Act 2's dialogue (#56), and every act
  after it.
- **Finding (1.2.0):** `quests:start` (admin) refuses a quest whose
  `requires` are not done ("Refused: requires"), and `quests:complete`
  refuses one that is not ready. A capture script can only run admin
  commands, so to show Hessel naming Saelred it would have to play the
  whole chain of a dozen quests through the browser first. Scenario
  tests reach the same point in a few lines through the quests API.
- **In the game:** #56's PR quotes the dialogue instead of a
  screenshot; `tests/act2.test.ts` walks it.
- **Engine issue:** [flagstone-engine#32](https://github.com/djcrafter999/flagstone-engine/issues/32), filed 2026-12-20 from the draft "quests: an admin command to finish a quest
  and its prerequisites". Repro: `flagstone capture` with a script
  whose first line is `await c.admin('quests:start capture
  game:q_late')` for a quest with `requires.quests`; it fails with
  "Refused: requires". Wanted: `quests:complete <player> <quest>
  --force` (or `quests:grant`) that marks the quest and its
  prerequisites done without rewards, for captures and moderators.
  Engine 1.2.0 (`@flagstone-engine/quests`, admin commands).

### Playing attack, death and rise animations

- **Needed for:** the attack, death and rise frames every M6 sprite
  sheet carries (#76; art-and-audio.md asks for attack 2-3, death 2 and
  rise 4 frames).
- **Finding (1.2.0):** the client picks `walk` while a step runs and
  otherwise the entity's `core:sprite` `animation` (default `idle`),
  with a facing suffix. Nothing in combat or npc changes that animation
  on a swing, a death or a spawn, so the frames never show. A server
  module could set `animation` to `attack` and back on `combat:hit`,
  but the change is a synced component write per swing and the timing
  would be the server's, not the client's frame clock.
- **In the game:** nothing yet; the frames are in the sheets.
- **Engine issue:** [flagstone-engine#33](https://github.com/djcrafter999/flagstone-engine/issues/33), filed 2026-12-20 from the draft "client: play one-shot animations on combat
  and npc events". Wanted: a sprite JSON field mapping events to
  one-shot animations (e.g. `"cues": { "combat:hit@attacker":
  "attack", "npc:spawned": "rise" }`) or a client API
  `playOnce(entity, animation)`, falling back to the state animation
  when the one-shot ends. Engine 1.2.0 (`@flagstone-engine/client`
  `presentation.ts`, `client.ts`).

### Theming panels and rich item tooltips

- **Needed for:** #81, parchment-and-iron panels and relic tooltips
  (design.md, UI and controls).
- **Finding (1.2.0):** the UI kit's login screens read `--tw-ui-*`
  variables, but in-game windows (`.tw-window`, `panels.ts`) and bag
  and hotbar slots (inline `SLOT_CSS` in inventory and skills) have
  fixed colours, and the bag's tooltip is the slot's plain `title`
  (name and description). A capture script also cannot hover a DOM
  element, so a tooltip cannot be shot with `flagstone capture`.
- **In the game:** the curses client adds one stylesheet over those
  class names and `[data-slot]` (with `!important` against the inline
  styles), and draws its own relic card on `mouseover` of
  `[data-item]`, blanking the slot's `title` while it shows.
  `tools/shoot-tooltips.cjs` takes the tooltip shots with Playwright
  against `flagstone dev`.
- **Engine issue:** [flagstone-engine#34](https://github.com/djcrafter999/flagstone-engine/issues/34) (tooltip hook), with the theming on [#16](https://github.com/djcrafter999/flagstone-engine/issues/16) and capture hover on [#10](https://github.com/djcrafter999/flagstone-engine/issues/10), filed 2026-12-20 from the draft "client: theme variables for windows and
  slots, and an item tooltip hook". Wanted: `--tw-window-*` and
  `--tw-slot-*` variables in `panels.ts` and the slot styles, a client
  API `inventory.tooltip((item, el) => HTMLElement | undefined)`, and a
  capture `c.player.hover(selector)`. Engine 1.2.0
  (`@flagstone-engine/client` `panels.ts`, `@flagstone-engine/inventory`
  `client.ts`, `@flagstone-engine/cli` `capture.ts`).

### Particles under the darkness

- **Needed for:** #82, curse auras (and the Claimant's smoke) that must
  read in a dark barrow.
- **Finding (1.2.0):** the `light` slot is a darkness overlay
  multiplied over the whole `world` slot, particles included, so an
  emitter outside every light is dimmed to the ambient like the floor.
  There is no way to mark a particle definition as glowing.
- **In the game:** each taker carries a lantern in a barrow, so a
  carrier's aura is always inside a light; the barrow ambients are dim,
  not black. The Claimant's smoke is dark anyway.
- **Engine issue:** [flagstone-engine#35](https://github.com/djcrafter999/flagstone-engine/issues/35), filed 2026-12-20 from the draft "particles: an `emissive` flag that draws a
  definition above the darkness". Engine 1.2.0
  (`@flagstone-engine/client` `effects.ts`, `@flagstone-engine/particles`
  `client.ts`).

