# Barrowtakers: engine notes

How this game sits on the engine. Config is described in words and
tables; the game project writes it.

- **Targets:** Flagstone v1.3.0 (the packet was written for v1.1.1; see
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
- **1.2.2:** fixes engine issues #18 to #23, all found here. #18
  and #19 are checked in `tests/engine.test.ts`.
- **1.3.0:** walks round one bystander again. 1.2.2 stopped a long walk for
  good there, so the game skipped it. `tests/engine.test.ts` ("one
  bystander on the path") checks it.
- **1.3.0, saves:** a save writes only what changed, and two ways to lose
  saved map data are fixed. Existing saves load as before.

## Modules

| Module | On? | Config that matters (in words) | Why |
|--------|-----|--------------------------------|-----|
| stats | Yes | Attributes might, nerve, wit (start 5, +1 per level). Resources: health (base 60, +10 per level, +4 per might, regen 1/s, public), focus (base 40, +3 per level, +3 per wit, regen 3/s), ward (base 100, +0 per level, +2 per nerve, regen 0, not public). Derived attack (base 4, +1.5 per level, +1 per might, +0.5 per wit) and defense (base 2, +1 per level, +0.5 per nerve). Max level 15. `xpCurve` is the game's own table (design.md, Stats). | R3; Ward is a resource so `stats:depleted` and the HUD bar come free. |
| flags | Yes | Defaults. | calling, charter_tier, name flags and name_rank, cat_ flags, ending flags, laid_saelred. |
| inventory | Yes | Currency named groats. Bag 20. Equip slots head, chest, feet, main_hand, off_hand, neck. Ownership 30 s; decay 10 minutes (so relics dropped on death last, R38). Pickup range 1. | Relics, charms, gear. |
| combat | Yes | Swing 1.5 s; range 1 (Sling players re-armed at 5 by the callings module); no regen in combat; respawn at the Lychgate (Marrowby) after 5 s, full restore. | R4; the curses module adds the Claimant's combat rule. |
| npc | Yes | Factions: `barrow` and `wild` hostile to players; `town` and `objects` hostile to nobody (objects attackable). Think every 500 ms. Corpses 3 s (cists 1 s). | Creatures, cists, seal-stones, town. |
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
  `twin_swap`.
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
    on 2 others over WebSockets. From the seventh minute on, tick p50 about
    9 ms and p99 26-38 ms, inside the 50 ms budget. No errors and no lost
    connections. Runs differ: the first one, before #219, had **one minute at
    55.9 ms, over the budget**, and a later run of that same code had none
    (42 ms at worst). So a minute over the budget can still happen.
  - *What 60 players used there:* 24% of one core on average, 30% in the
    busiest minute; 290 MB of memory at most, level after the first minutes;
    0.84 Mbit/s sent to all players together (about 14 kbit/s each), 1.8 in
    the busiest minute, without TCP, TLS or the first download of the game.
  - *Machine:* a cloud container with 4 virtual CPUs (Intel Xeon, 2.1 GHz),
    16 GB, Node 26.14. A rented server will differ: run it there again.
    The tick loop runs on one core, so a fast core matters more than many.
  - *Where slow ticks come from:* twice a second the engine's party frames
    look up every party member once per open map, and each look-up sorts the
    list of maps. With the other look-ups that is more than half of those
    ticks ([#218](https://github.com/djcrafter999/barrowtakers/issues/218)).
  - *The game's own share* ([#219](https://github.com/djcrafter999/barrowtakers/issues/219)):
    the barrows module now parses a map's `barrow` property once, not several
    times a tick. The same simulated 30 minutes, before and after on one
    machine: mean tick p50 6.3 to 5.5 ms, mean p99 25.5 to 24.4 ms, and every
    taker did the same. `curses:ward` still does its second's work on one
    tick (about 3.7 ms for 60 takers, measured in #88), partly the engine's
    look-ups: measure it again when #218 is fixed.

## Engine gaps

### Open engine issues

One line per open engine issue and what in the game waits on it. Each stand-in is marked `// ENGINE-GAP: <link>` (`grep -rn "ENGINE-GAP" scripts modules map-scripts tools`).

- [barrowtakers#218](https://github.com/djcrafter999/barrowtakers/issues/218) map look-ups (`world.instanceOf`) get slower with every open map: nothing stands in for it; slow ticks at 60 players wait on it (reported from the load test, no engine issue yet).
- [barrowtakers#224](https://github.com/djcrafter999/barrowtakers/issues/224) a status chip without a countdown: the curses client takes the seconds off curse chips.
- [barrowtakers#225](https://github.com/djcrafter999/barrowtakers/issues/225) the game's name on the login page and tab: nothing stands in, both say "Flagstone".
- [barrowtakers#226](https://github.com/djcrafter999/barrowtakers/issues/226) number keys and Escape in a conversation: nothing stands in, answers need a click.
- [barrowtakers#228](https://github.com/djcrafter999/barrowtakers/issues/228) names of things on one tile: nothing stands in, they print over each other.
- [barrowtakers#234](https://github.com/djcrafter999/barrowtakers/issues/234) names, health bars and numbers above the darkness: nothing stands in, they can't be read outside the lantern.
- [barrowtakers#236](https://github.com/djcrafter999/barrowtakers/issues/236) windows used from the keyboard: nothing stands in for the engine's windows; the cleansing panel does it itself.
- [#24](https://github.com/djcrafter999/flagstone-engine/issues/24) walking speed: Leaden writes `Movement.speedMs`.
- [#25](https://github.com/djcrafter999/flagstone-engine/issues/25) resources kept through respawn: Ward saved and restored around death.
- [#26](https://github.com/djcrafter999/flagstone-engine/issues/26) spawners that never refill, corpse time per NPC: barrow spawners at `NEVER` (one day).
- [#27](https://github.com/djcrafter999/flagstone-engine/issues/27) refusing one item's drop: Grasping relics given back after a drop.
- [#28](https://github.com/djcrafter999/flagstone-engine/issues/28) a skill that refuses before it costs: Hush pays its own cost and cooldown.
- [#29](https://github.com/djcrafter999/flagstone-engine/issues/29) spawning an NPC at a level: the Claimant levelled up with `addXp` ("Level N!" shows).
- [#30](https://github.com/djcrafter999/flagstone-engine/issues/30) replacing an item in a slot: cleansing moves the twin back with `inventory:move`.
- [#31](https://github.com/djcrafter999/flagstone-engine/issues/31) a title line on a name tag: titles show only as a gold name.
- [#32](https://github.com/djcrafter999/flagstone-engine/issues/32) a forced quest finish for captures: late-act dialogue shots in PRs.
- [#33](https://github.com/djcrafter999/flagstone-engine/issues/33) one-shot animations: attack, death and rise frames ([barrowtakers#181](https://github.com/djcrafter999/barrowtakers/issues/181)).
- [#34](https://github.com/djcrafter999/flagstone-engine/issues/34) an item tooltip hook: the relic card drawn on `mouseover`.
- [#35](https://github.com/djcrafter999/flagstone-engine/issues/35) emissive particles: nothing yet (carriers always hold a lantern).
- [#8](https://github.com/djcrafter999/flagstone-engine/issues/8) short player commands: `/curses:hawk` and `/curses:commissions` instead of `/hawk` and `/commissions`, and `/curses:help` for the market page (`/help` prints one line per command).
- [#16](https://github.com/djcrafter999/flagstone-engine/issues/16) themeable windows and slots: `modules/curses/theme.ts` overrides with `!important`.
- [#10](https://github.com/djcrafter999/flagstone-engine/issues/10) capture clicks and hovers: tooltip shots taken with `tools/shoot-tooltips.cjs`, first-run tips with `tools/shoot-onboarding.cjs`.

### Known engine bugs

Bugs get no workaround in the game. Each line stays until the fix ships.

- **A double click in a conversation also answers the next page**
  (`dialogue`, confirmed on 1.3.0; fix planned after 1.4.0, no date).
  `dialogue:choose` sends the answer's number but not the page it was
  shown on. Worst cases here: choosing a calling at the Reeve without
  reading the confirmation, and taking the purse for the Reeve's secret,
  neither of which can be undone. The full list and the failing test are
  in [barrowtakers#215](https://github.com/djcrafter999/barrowtakers/issues/215).
- **Enter on a focused button opens the chat** (`client`, confirmed on
  1.3.0). Space presses the button. Every window has it, the cleansing
  panel included ([barrowtakers#235](https://github.com/djcrafter999/barrowtakers/issues/235)).
- **Logging in cuts health down to the maximum without gear or calling**
  (`stats`, confirmed on 1.3.0; reported). `stats` cuts the saved health,
  focus and Ward to their maximum before the modifiers from gear and from
  `modules/callings` are back. A Spade at 98 of 98 health returns at 80, a
  Bell loses 10 health, 10 focus and 4 Ward, a Sling 10 health and 6
  focus. The failing test is in
  [barrowtakers#229](https://github.com/djcrafter999/barrowtakers/issues/229).

### Sounds in one party's copy of a barrow

- **Since 1.2.2 (still so in 1.3.0):** `audio.play` at a point without `to`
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

### Keeping a resource through respawn

- **Needed for:** R4 (Ward is not changed by death), M1.
- **Finding (1.2.0):** combat's respawn sets every stats resource to
  `restore` x max, Ward included; there is no per-resource choice.
- **Workaround in the game:** the curses module keeps each player's Ward
  on `combat:died` and sets it back on `combat:respawned`.
- **Engine issue:** [flagstone-engine#25](https://github.com/djcrafter999/flagstone-engine/issues/25), filed 2026-12-20 from the draft "combat: choose which resources respawn
  restores". Games keep some resources through death (sanity, corruption,
  hunger, a curse meter). A `respawn.resources` list (or a per-resource
  `restore` map) would replace the listener pair.

### Spawners that never refill

- **Needed for:** cists, seal-stones and the Sleeping creatures of a
  barrow, which stay dead for the instance's life (M1).
- **Finding (1.2.0):** `npc_spawner` always replaces a dead NPC after
  `respawnMs`; 0 means at once. Corpse time is one config for all NPCs,
  so cists cannot have 1 s while wights have 3 s.
- **Workaround in the game:** barrow spawners use `respawnMs` of one day,
  far longer than any instance lives. Cists keep the 3 s corpse.
- **Engine issue:** [flagstone-engine#26](https://github.com/djcrafter999/flagstone-engine/issues/26), filed 2026-12-20 from the draft "npc: spawners that do not respawn, and corpse
  time per NPC". A `respawn: false` (or `respawnMs: null`) on
  `npc_spawner` for one-shot spawns (chests, bosses, breakables), and an
  optional `corpseMs` on the NPC content.

### Refusing an item drop

- **Needed for:** Grasping relics (R13), M3.
- **Finding (1.2.0):** `ServerContext.guard(check)` can refuse any
  intent, but the check gets only the instance, the entity and the
  intent's name, not its data, so it cannot tell which item is being
  dropped. Refusing every drop while a grasping relic is carried would
  be wrong. The give-back workaround stays.
- **Workaround in the game:** on `itemRemoved` followed by a ground item
  of a grasping relic belonging to that character, the curses module
  despawns the ground item and gives the relic back in the same tick.
  The player sees it leave and return, which suits "it crawls back".
- **Engine issue:** [flagstone-engine#27](https://github.com/djcrafter999/flagstone-engine/issues/27), filed 2026-12-20 from the draft "inventory: let modules refuse a drop". Games
  with soulbound, quest or cursed items need some items never to reach
  the ground. A hook that may refuse `inventory:drop` per item (with a
  reason code) would do it without a give-back trick. Passing the
  intent's data to module guards would do it too.

### A skill that may fail before it costs anything

- **Needed for:** Hush (R36), M2: outside a barrow it fails with "There
  is nothing here to hush." and its cooldown is not spent.
- **Finding (1.2.0):** the skills module pays a skill's cost and starts
  its cooldown before its effects (and so its `script`) run, and a
  module guard (`ctx.guard`) sees only the intent's name, not which
  skill is used. Nothing can refuse one skill early.
- **Workaround in the game:** `barrowtakers:hush` has no cost or
  cooldown in content; its script checks the barrow, its own 120 s
  cooldown and 20 focus, spends them only on success, and sends the
  caster a `skills:used` event with the real cooldown so the hotbar
  shows it.
- **Engine issue:** [flagstone-engine#28](https://github.com/djcrafter999/flagstone-engine/issues/28), filed 2026-12-20 from the draft "skills: let a skill refuse before it costs
  anything". Location-bound or state-bound skills (only in a dungeon,
  only near water, only with a pet) need a check before costs. A
  `requires` script on the skill (returns a refusal code and line) run
  in `use` before `affordable`, or the intent's data passed to module
  guards, would do it.

### Spawning an NPC at a level

- **Needed for:** the Claimant (R19), M2: its level is its carrier's
  level + 2 and its health three times a normal NPC of that level.
- **Finding (1.2.0):** `npc.spawn(instance, npc, at)` takes no level or
  bonus; the NPC gets its content's level, and `stats.init` does nothing
  to an entity that already has stats.
- **Workaround in the game:** the curses module spawns the level-1
  `barrowtakers:claimant` and raises it with `stats.addXp` to the level
  it needs (its attributes grow as a character's do), then adds a
  `health` modifier of `mul: 2`. Side effect: a "Level N!" floats over
  the Claimant as it appears.
- **Engine issue:** [flagstone-engine#29](https://github.com/djcrafter999/flagstone-engine/issues/29), filed 2026-12-20 from the draft "npc: spawn an NPC at a given level". Scaled
  enemies (summons, level-matched elites, party scaling) need
  `spawn(instance, npc, at, { level?, bonus? })` passed through to
  `stats.init`.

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

### Putting an item in a given bag slot

- **Needed for:** R27, the clean twin in the same bag slot.
- **In the game:** the curses module takes the relic, gives the twin,
  and if it landed elsewhere runs the public `inventory:move` intent
  through `world.intents.handle` to put it in the old slot.
- **Engine issue:** [flagstone-engine#30](https://github.com/djcrafter999/flagstone-engine/issues/30), filed 2026-12-20 from the draft "inventory: an API to replace an item in a
  slot" (`inventory.replace(entity, slot, item)`), so swaps such as
  upgrades and cleansing keep the slot without going through an intent.

### Player commands without the module's prefix

- **Needed for:** `/commissions` (R26) and `/hawk` (R43), M3.
- **Finding (1.2.0):** a module's `ctx.command` name must start with
  `<module id>:` or `<module id>-` (`module-host.js`, `own()`), and
  `AdminCommands.run` looks a typed name up exactly. A game-local
  module therefore cannot give players `/hawk`; the nearest is
  `/curses:hawk`. Nothing else (game config, scripts, the chat module)
  registers commands.
- **In the game:** the commands are `curses:commissions` and
  `curses:hawk`, role `player`; players type `/curses:commissions` and
  `/curses:hawk <slot> <price>`. design.md's UI section says so. When
  the engine allows it, rename them to the design's `/commissions` and
  `/hawk`.
- **Engine issue:** [flagstone-engine#8](https://github.com/djcrafter999/flagstone-engine/issues/8) (an existing issue; Barrowtakers commented), filed 2026-12-20 from the draft "server: let modules register player commands
  with short names". Repro: a game-local module `curses` calls
  `ctx.command({ name: 'hawk', role: 'player', ... })`; the server
  throws "Module 'curses' registers command 'hawk'; its name must start
  with 'curses:'." Player-facing commands want short names (`/hawk`,
  `/roll`, `/who`). Either an `aliases` list on the command (checked for
  clashes at boot), or allowing unprefixed names for `role: 'player'`
  commands with a clash check, would do it. Engine 1.2.0
  (`@flagstone-engine/server`, `src/module-host.ts`).

### A title on a name tag

- **Needed for:** the titles "Layer of Kings" and "Keeper of the
  Catalogue" (#69, story.md: "a flag the name tag reads").
- **Finding (1.2.0):** the name tag is the `core:name` component's
  text. A client module's `decorate` can add bars, a highlight and a
  label colour, but not text. Changing `core:name` itself would rename
  the character everywhere (chat, `findPlayer`, trade requests, saves).
- **In the game:** the `callings` module keeps the earned title on an
  observed `callings:title` component and the client draws a titled
  character's name tag in gold (`titleColor`). The title's words show in
  the system line that grants it and in tests, not on the tag.
- **Engine issue:** [flagstone-engine#31](https://github.com/djcrafter999/flagstone-engine/issues/31), filed 2026-12-20 from the draft "client: let a decoration add a second line to
  a name tag". Repro: a client module with
  `ctx.decorate(() => ({ label: 'Layer of Kings' }))` fails to type-check
  (`Decoration` has only `bars`, `labelColor`, `highlight`). Wanted: an
  optional `subtitle` (or `labelSuffix`) on `Decoration`, drawn under or
  after the name. Engine 1.2.0 (`@flagstone-engine/client`
  `modules.ts`, `renderer.ts`).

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

