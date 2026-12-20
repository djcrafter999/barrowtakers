# Barrowtakers: engine notes

How this game sits on the engine. Config is described in words and
tables; the game project writes it.

- **Targets:** Flagstone v1.2.0 (the packet was written for v1.1.1; see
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

Upgrade at the start of each milestone: read the CHANGELOG since the
version in `package-lock.json`, bump every `@flagstone-engine/*` package
together, then validate and test.

## Modules

| Module | On? | Config that matters (in words) | Why |
|--------|-----|--------------------------------|-----|
| stats | Yes | Attributes might, nerve, wit (start 5, +1 per level). Resources: health (base 60, +10 per level, +4 per might, regen 1/s, public), focus (base 40, +3 per level, +3 per wit, regen 3/s), ward (base 100, +0 per level, +2 per nerve, regen 0, not public). Derived attack (base 4, +1.5 per level, +1 per might, +0.5 per wit) and defense (base 2, +1 per level, +0.5 per nerve). Max level 15. Default XP curve until M7. | R3; Ward is a resource so `stats:depleted` and the HUD bar come free. |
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

## Hooks and scripts

- **Formula hooks:** none replaced at launch. The XP curve may be
  replaced in M7 if pacing misses its targets.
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

- **Players:** 20-60 online. Measured engine budget: 100 players and
  1,000 NPCs on 2 cores (tick p99 26-44 ms against 50 ms).
- **NPCs:** a barrow instance at Sleeping holds 15-25 NPCs (critters,
  wights, cists, seal-stones); at Risen up to 24 risen wights more, plus
  guardian and king: about 50 at worst. With 60 players in 15-20
  parties, if a third of instances are at Risen at once, that is about
  15 x 25 + 6 x 25 = 525, plus about 30 in town and on the Downs:
  under the measured 1,000. Rising caps (R34) are the lever if not.
- **Instances:** at most 30 per barrow map; released 5 minutes after
  empty.
- **Per-second work:** Ward drain for each online player and Wake for
  each barrow instance are one small update each per second; Wightsworn
  retargeting runs every 500 ms only in instances with a Wightsworn
  carrier.
- **Particles:** curse auras are 2-4 motes per family per carrier; under
  2,000 in a five-player Wrath fight (checked in M6).
- **Check:** the M7 load test (60 bots, 15 parties, 30 simulated
  minutes).

## Engine gaps

### Open engine issues

One line per open engine issue and what in the game waits on it. Each stand-in is marked `// ENGINE-GAP: <link>` (`grep -rn "ENGINE-GAP" scripts modules map-scripts tools`).

- [#18](https://github.com/djcrafter999/flagstone-engine/issues/18) arrivals can land on a portal tile: nothing (arrival tiles sit two tiles from portals).
- [#19](https://github.com/djcrafter999/flagstone-engine/issues/19) onSpawn scripts at boot cannot use the npc API: single shades in the boot templates (`scripts/twins.ts`).
- [#20](https://github.com/djcrafter999/flagstone-engine/issues/20) audio.play at a point misses perParty instances: nothing (`modules/barrows` passes `to`).
- [#21](https://github.com/djcrafter999/flagstone-engine/issues/21) reach objectives refuse floors below 0: nothing (triggers count custom objectives).
- [#22](https://github.com/djcrafter999/flagstone-engine/issues/22) trade request line stays after accepting with T: nothing (cosmetic).
- [#23](https://github.com/djcrafter999/flagstone-engine/issues/23) own() shows max = current for private resources: the engine frame's Ward line (the game draws its own bar).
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
- [#8](https://github.com/djcrafter999/flagstone-engine/issues/8) short player commands: `/curses:hawk` and `/curses:commissions` instead of `/hawk` and `/commissions`.
- [#16](https://github.com/djcrafter999/flagstone-engine/issues/16) themeable windows and slots: `modules/curses/theme.ts` overrides with `!important`.
- [#10](https://github.com/djcrafter999/flagstone-engine/issues/10) capture clicks and hovers: tooltip shots taken with `tools/shoot-tooltips.cjs`.

### Changing a player's walking time

- **Needed for:** Leaden (R7), M1.
- **Finding (1.2.0):** a module's server part gets `world`, and the sim
  reads `Movement.speedMs` at every step (`ticksFor(speedMs x moveCost)`).
  The server sets it from `player.speedMs` when a character is spawned,
  so the curses module sets it from that base and the Leaden stacks, and
  sets it again in `onPlayerArrive` (each map change spawns the
  character anew). This is writing a core component rather than a
  documented API, so the engine issue below is still worth filing.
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

### A private resource's maximum on the client

- **Needed for:** the Ward bar (design.md, UI), M1.
- **Finding (1.2.0):** the stats client's `own()` takes a resource's max
  from `stats:vitals`, which carries public resources only, so a private
  one (Ward) reports max = current. The engine's character frame shows
  "Ward 28 / 28".
- **Workaround in the game:** the curses module sends the carrier
  `curses:ward` (current, max, thin, weight) and draws its own Ward bar.
  The frame's own Ward line stays misleading until the engine fixes it.
- **Engine issue:** [flagstone-engine#23](https://github.com/djcrafter999/flagstone-engine/issues/23), filed 2026-12-20 from the draft "stats: own() reports max = current for
  non-public resources". Sync the owner's resource maxima (for example on
  `stats:stats` or a small owner-only component) so the frame and
  `own()` are right for every resource.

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

### Reach objectives on floors below 0

- **Needed for:** nothing blocking. Act 1's "reach" stages (the Reed
  Bower's door, Pell's mark) are on Reedbarrow's floor -1; the story
  already names triggers for them (`throne_reedbarrow`, `pell_mark`).
- **Finding (1.2.0):** a quest `reach` objective's `floor` must be
  `>= 0`, though maps may have negative floors (barrows go down to -1
  and -2). `npx flagstone validate` with
  `{ "reach": { "map": "barrowtakers:reedbarrow", "x": 24, "y": 30, "floor": -1 } }`
  in a quest stage gives:
  `TW1001 error at content/quests/q_reed_queen.json:18 /stages/0/objectives/0/reach/floor: Too small: expected number to be >=0`.
- **In the game:** the triggers run `barrowtakers:reached`, which counts
  the custom objective `reach_<trigger>`. This is the design's own
  choice (story.md: "reach the trigger"), not a workaround.
- **Engine issue:** [flagstone-engine#21](https://github.com/djcrafter999/flagstone-engine/issues/21), filed 2026-12-20 from the draft "quests: allow `reach.floor` below 0". The
  quests module's reach schema uses `z.number().int().min(0)` for
  `floor`; floors are any integer elsewhere (map `floors`, stairs,
  positions). Repro: the quest above plus a two-floor map with floor -1;
  `validate` rejects it.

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

### Arriving onto a portal tile

- **Found in:** M1 end-to-end test (#17), engine 1.2.0.
- **What happens:** a transfer or teleport whose tile is taken lands on
  the nearest free tile (`MapInstance.findFreeTile`, breadth-first,
  north first). A portal tile counts as free, so a second party member
  leaving Brinebarrow landed on the Downs' mouth tile (40,30) without
  going through it. Standing there, they block the mouth for everyone,
  and walking to it does nothing because they are already on it.
- **In the game:** the mouth's arrival tile is two tiles out (40,32), so
  a party of five spills north onto (40,31) and around it, never onto
  the mouth. This is a placement choice, not a workaround: a portal's
  arrival tile should not sit next to another portal anyway.
- **Engine issue:** [flagstone-engine#18](https://github.com/djcrafter999/flagstone-engine/issues/18), filed 2026-12-20 from the draft "sim: findFreeTile can place an arrival on a
  portal tile". Repro: a map with a portal at (5,4) and an arrival
  point at (5,5); stand bot A on (5,5), bring bot B through a portal to
  (5,5). B lands on (5,4) and is not sent on. Expected: arrivals skip
  portal and trigger tiles (or fire them), like they skip blocked ones.
  Engine 1.2.0 (`@flagstone-engine/sim`), `src/instance.ts`
  `findFreeTile`.

### Putting an item in a given bag slot

- **Needed for:** R27, the clean twin in the same bag slot.
- **In the game:** the curses module takes the relic, gives the twin,
  and if it landed elsewhere runs the public `inventory:move` intent
  through `world.intents.handle` to put it in the old slot.
- **Engine issue:** [flagstone-engine#30](https://github.com/djcrafter999/flagstone-engine/issues/30), filed 2026-12-20 from the draft "inventory: an API to replace an item in a
  slot" (`inventory.replace(entity, slot, item)`), so swaps such as
  upgrades and cleansing keep the slot without going through an intent.

### A trade request that stays up after T accepts it

- **Found in:** M3, the trade capture (#36), engine 1.2.0.
- **What happens:** when bob asks to trade and the player accepts by
  pressing `T` next to him (the README: "asking someone who already
  asked you counts as accepting"), the trade window opens, but the
  "Trade requests" panel keeps "bob wants to trade. Accept / Decline"
  for up to 30 s. Its Accept then sends `trade:answer` for a request
  that no longer exists (`no_request`). The client deletes a request
  from `asks` only on its own buttons, a cancel, or the 30 s timer, not
  when a trade opens. See `docs/shots/trade-window.png`.
- **In the game:** nothing to do; it is cosmetic.
- **Engine issue:** [flagstone-engine#22](https://github.com/djcrafter999/flagstone-engine/issues/22), filed 2026-12-20 from the draft "trade client: the request line stays after
  accepting with T". Repro: two players 1 tile apart; B sends
  `trade:request {entity: A}`; A presses `T`. Expected: the requests
  panel closes when the trade window opens (clear `asks` for the other
  player whenever `trade:window` appears). Engine 1.2.0
  (`@flagstone-engine/trade`, `src/client.ts`, the `trade:requests`
  panel).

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

### onSpawn scripts at boot cannot use the npc module

- **Found in:** M5, Twinbarrow's twin shades (#61), engine 1.2.0.
- **What happens:** the npc module fills every map's spawners in its own
  `setup`, before the module host has enabled its API. An NPC whose
  `onSpawn` script calls `ctx.use('npc')` (to spawn a companion, or list
  who is near) throws `Module 'npc' is not enabled.` and the server does
  not start. The same script works for NPCs spawned later (a party's
  copy of a barrow opening, a spawner refilling, `npc.spawn`).
- **In the game:** `shade_pair` returns early while `ctx.has('npc')` is
  false. That only happens for the map templates filled at boot, which
  nobody plays in (barrows are `perParty`); every copy a party enters
  pairs its shades. `tests/twinbarrow.test.ts` checks the pairs in a
  party's copy.
- **Engine issue:** [flagstone-engine#19](https://github.com/djcrafter999/flagstone-engine/issues/19), filed 2026-12-20 from the draft "npc: onSpawn runs before the npc API is
  enabled for spawners filled at boot". Repro: an NPC
  `{ "onSpawn": "game:pair" }` where `game:pair` is
  `defineScript('game:pair', (ctx) => ctx.use('npc').list(ctx.instance))`,
  placed by an `npc_spawner` on the start map; `t.startGame(game)` in a
  scenario throws `Module 'npc' is not enabled.` from
  `npc/src/server.ts` `setup` -> `fill` -> `spawn` -> `runScript`.
  Expected: spawners are filled after every module's API is enabled (or
  the npc API is enabled before `fill`). Engine 1.2.0
  (`@flagstone-engine/npc`, `@flagstone-engine/server` `module-host.ts`).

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

### A sound at a point in a party instance

- **Needed for:** M6 sounds heard where they happen inside a barrow:
  grave rises, earthfall, the king's horn, a cist breaking (#79).
- **Finding (1.2.0):** `audio.play(id, { x, y, floor, map })` without
  `to` looks up `world.instances.get(map, 'shared')`, so for a perParty
  barrow it plays to the players of the shared instance (there are none)
  instead of the party inside. `particles.burst` takes an `instance` key
  for the same reason; `audio.play` has none.
- **In the game:** the barrows module passes the instance's players as
  `to`, with the point as `at`, which plays positionally to the right
  people.
- **Engine issue:** [flagstone-engine#20](https://github.com/djcrafter999/flagstone-engine/issues/20), filed 2026-12-20 from the draft "audio: play at a point in a non-shared
  instance". Repro: a scenario with a perParty map, a bot inside, and
  `ctx.use('audio').play('game:x', { x, y, floor, map })`: the bot gets
  no `audio:play`. Wanted: an optional `instance` on the point, as
  `particles.burst` has. Engine 1.2.0 (`@flagstone-engine/audio`
  `server.ts`).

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

