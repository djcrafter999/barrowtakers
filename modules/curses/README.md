# curses

Barrowtakers' curses, Ward and the Claim (`docs/design.md`, R5-R30,
R42-R44). It grows issue by issue; what it does now:

- **R6:** on every bag or equipment change, on entering the world and on
  each map arrival, counts cursed relics per family (tags, R5) and sets
  the family's status (`barrowtakers:curse_<family>`) to that many stacks,
  at most 3. Curses about to run out are refreshed every 10 s.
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
- **R4:** death does not change Ward (combat's respawn refills every
  resource, so the module puts Ward back).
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
