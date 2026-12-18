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
- **R4:** death does not change Ward (combat's respawn refills every
  resource, so the module puts Ward back).

`ctx.use('curses')`: `carried(entity)` (relics per family),
`evaluate(entity)`.

## Config

| Field | Default | Meaning |
|-------|---------|---------|
| `maxStacks` | 3 | Most stacks of one family. |
| `refreshMs` | 10000 | How often carried curses are refreshed. |
| `leadenPerStack` | 0.2 | Walking time added per Leaden stack. |
| `gnawingEveryMs` | 4000 | Gnawing's beat. |
| `wightswornRadius` | 8 | Reach of Wightsworn's pull. |
| `wightswornEveryMs` | 500 | How often it pulls. |
