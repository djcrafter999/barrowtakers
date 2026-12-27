# curses

Barrowtakers' curses, Ward and the Claim (`docs/design.md`, R5-R30,
R42-R44). It grows issue by issue; what it does now:

- **R6:** on every bag or equipment change, on entering the world and on
  each map arrival, counts cursed relics per family (tags, R5) and sets
  the family's status (`barrowtakers:curse_<family>`) to that many stacks,
  at most 3. Curses about to run out are refreshed every 10 s.
- **R44:** when a bag or equipment change gives a family its first
  stack, the carrier hears "The <relic>'s curse settles on you:
  <Family>."; when it takes the last, "<Family> lifts.". Map changes and
  respawns re-make the statuses silently.
- **R13 Grasping:** a guard on `inventory:drop` refuses (`grasping`) to
  drop a relic tagged `grasping`, with "The <relic> crawls back into your
  pack." Trade, cleansing, the Claim and R38's death drop do not go
  through that intent, so those still take it.
  Tallow's shop lists every non-grasping cursed relic by id.
- **R26 market days:** the store's `market` key holds the day number,
  its two families and the server time spent in it (counted each second,
  saved every 10 s and on a roll), so a day survives restarts. A day
  lasts 2 hours; the first rolls on the first tick. Families come from
  an RNG seeded from the world's seed and the day number (not the
  world's own stream). A roll sends a global line. `shops:sold` of a
  clean relic to Quennell whose cursed twin's family is commissioned
  adds half its value. Dialogue condition `commissioned {family}`
  (Quennell's and Tallow's lines). Commands: `curses:commissions`
  (player, `/commissions` for short) and `curses:market roll` (admin).
- **R43 hawk:** `curses:hawk <slot> <price>` (role player, `/hawk` for short; slots from 1)
  posts "<player> hawks <relic> (<Family>, weight w, rank r) for <price>
  groats at <place>." to everyone, once per 60 s per character. Empty
  slots, non-relics and a missing price are refused without spending
  the minute. The place is the first area of the map property `place`
  the player stands in, else its `name`, else the map id in words.
- **Market help:** `curses:help` (role player) prints `MARKET_HELP`, the
  page on hawking, commissions and trading; `/help` lists it.
- **Contracts:** the repeatable quests wait an hour of server time or a
  market day between hand-ins. The module counts server time across
  restarts (`clockMs`, kept with the market day). Dialogue condition
  `contract_open {quest, everyMs | perMarketDay}`; the quests'
  `onComplete` script `barrowtakers:contract_done` records the hand-in
  (flags `contract_<quest>`, `contract_day_<quest>`) and pays the
  rewards that scale (Claimant Bounty: 100 XP x level; Cleansing
  Contract: 30 groats and 80 XP per tier of the lowest-tier relic
  counted, kept in the flag `contract_tier`). A finished rite on a relic
  of a commissioned family also counts `cleansed_commissioned`, and every
  rite counts `cleansed_<item>` for the relic itself (`cleansed_crown_half_sun`).
- **Catalogue:** each clean relic sold to Quennell sets the flag
  `cat_<relic>` and counts `sold_family_clean_<family>` (its cursed
  twin's family) for `q_catalogue`.
- **R42 trade:** relics trade like any item (the kit's trade module with
  defaults). The swap's own bag changes re-evaluate both sides, and
  `trade:completed` evaluates both again, so statuses, Leaden walking
  and Ward weight match the new bags in the trade's tick. A carrier who
  trades away the last relic sees the Claimant fade 3 s later (R21).
- **R7 Leaden:** sets the carrier's `Movement.speedMs` to the game's
  walking time x (1 + 0.2 per stack), again after every map change.
- **R8, R10, R11 (attack):** Brine, Feeble and Wightsworn work through
  their statuses' modifiers.
- **R9 Gnawing:** 1 damage per stack every 4 s, dealt by the module
  (`combat.damage` with no attacker), so it ignores defense and keeps the
  carrier in combat.
- **R11 Wightsworn:** every 500 ms, each barrow creature within 8 tiles
  with sight of a Wightsworn carrier targets the carrier with the most
  stacks, then the nearest.
- **R16-R18 Ward:** each second, for characters online (not lingering),
  Ward drains by W / 120 (W: summed relic weight), or with W = 0 regains
  1 per 6 s, 1 per s on a `saltwell` tile. Whole points are applied; the
  remainder is carried. Crossing to 30 or below sends "Your Ward is thin.
  Something has noticed." once until Ward is above 30 again.
- **Ward bar:** `curses:ward` `{ current, max, thin, weight }` goes to the
  carrier's client when it changes; the client draws the bar under the
  character frame and pulses it while thin.
- **Signs (#237):** the client draws each family another taker carries as
  its icon over the name, read from the `fx_curse_*` emitters everyone
  sees (`signs.ts`), with a pale bar under it from 2 stacks.
- **R4:** death does not change Ward (`respawn.resources` in the game's combat
  config keeps it).
- **R28, R29 names:** a relic's `rank<N>` tag is the name-rank its rite
  needs; the panel lists relics above the player's rank greyed with
  "Needs N names" and `curses:cleanse` refuses them (`needs_names`). The
  first cleanse of a relic with a `whispers:<name>` tag sets the flag
  `name_<relic>`, sets `name_rank` to the count of such flags, adds 1
  to `names_<king>` (the clean twin's king tag) and sends the whisper
  line and "You have learned one of <King>'s names (n of total)."
- **q_the_claim:** dialogue condition `carries_cursed` (cursed weight
  above 0) and action `ward_test`, which sets the carrier's Ward to 0;
  the Claim follows within a second. Surviving it counts the custom
  objective `claim_survived`.
- **R27 cleansing rite:** Hessel's dialogue runs the action
  `curses:cleansing`, which sends `curses:cleansing` `{ relics }` (each
  cursed relic in the bag with a `_clean` twin: slot, name, weight, fee)
  and opens the panel. Choosing one sends the intent `curses:cleanse
  { slot }` (refused: `rite_in_progress`, `too_far` from the cleanser,
  `not_cleansable`, `no_money`). The fee is paid, then the player has
  60 s to step onto a free `saltwell_circle` tile and stands there 10 s
  per weight. Stepping off, dying, leaving, the relic leaving the bag or
  the time running out cancel with a full refund. When done, the relic
  becomes its clean twin in the same slot. `curses:rite` `{ state, item,
  leftMs }` drives the Rite line under the Ward bar.
- **R30:** a finished rite gives 15 XP per weight point.
- **Quests:** a finished rite counts the custom objective `cleansed`; a
  cursed relic sold to the fence (`fence`, default `shop_tallow`) counts
  `sold_to_fence`.
- **R14 charms:** an equipped item tagged `ward_<family>` (the six
  charms, at the neck) wards that family: no status from it, no Leaden
  slowing, no Wightsworn pull, and its relics count half towards W.
- **R19-R22 the Claim:** each second, a character in the world at Ward
  0 with a cursed relic in the bag gets a Claimant (`claimant`, default
  `barrowtakers:claimant`) on the nearest free tile within 4, raised to
  their level + 2 with health x3. A combat rule lets it attack only its
  carrier; anyone may attack it. While it lives Ward is held at 0 and
  nothing restores it (`claimed(entity)`; salt and Passing Bell check
  it). Killing the carrier takes the heaviest cursed relic (then the
  most valuable, then the first) and leaves Ward 50 at respawn. Killed,
  it drops grave-salt (its loot) and sets Ward 40; everyone else who hurt
  it counts `claimant_helped`. With no cursed relic for 3 s it fades.
  Logging out (or lingering disconnected) takes it away; coming back
  online at Ward 0 brings one 10 s later. A carrier who changes map gets
  a new one there. Its end while the carrier lives counts
  `claim_survived`. Claims are kept by character, since entity ids
  change with the map.
- Admin: `curses:claim <player>` sets Ward 0 and sends the Claimant now.
- R28 (rank gate) and R29 (names) come with M2.
- Admin: `curses:cleansing <player>` opens the panel anywhere (captures).

`ctx.use('curses')`: `carried(entity)` (relics per family), `warded(entity)`, `weight(entity)`, `claimed(entity)`,
`evaluate(entity)`, `rite(entity)` (the rite in progress).

## Config

| Field | Default | Meaning |
|-------|---------|---------|
| `maxStacks` | 3 | Most stacks of one family. |
| `refreshMs` | 10000 | How often carried curses are refreshed. |
| `leadenPerStack` | 0.2 | Walking time added per Leaden stack. |
| `gnawingEveryMs` | 4000 | Gnawing's beat. |
| `wardDrainPerWeight` | 1/120 | Ward per second per weight point. |
| `wardRegenEveryMs` | 6000 | Regen beat with nothing cursed. |
| `wardThin` | 30 | The warning line. |
| `wightswornRadius` | 8 | Reach of Wightsworn's pull. |
| `wightswornEveryMs` | 500 | How often it pulls. |
| `cleanser` | `barrowtakers:mother_hessel` | Who offers the rite. |
| `cleanserRange` | 3 | How close to her a rite can be paid for. |
| `cleanseFee` | 0.4 | Fee as a share of the relic's value. |
| `riteReachMs` | 60000 | Time to reach a circle. |
| `riteMsPerWeight` | 10000 | Time on the circle per weight. |
| `cleanseXpPerWeight` | 15 | XP per weight (R30). |
| `fence` | `barrowtakers:shop_tallow` | Sales here count `sold_to_fence`. |
