# barrows

Barrowtakers' barrows: Wake, stages, rising dead, guardians, Wrath,
death drops, run summaries and the charter check (`docs/design.md`,
R31-R41). It grows issue by issue; what it has now:

- The `grave` entity type: a spot wights rise from (no props).
- The `barrow` map property: `tier`, `king`, `guardian`, `guardianSpot`,
  `throneSpot`, `wight` and `earthfall` (a list of `{ x, y, floor }`).
- **R31 Wake:** per barrow instance, in the module's store under
  `wake:<instance key>`, from `instances:opened` until the instance is
  closed or released (a new copy starts at 0).
- **R32:** +1 every 9 s while a player is inside; +2 per relic picked up
  (relics a player dropped in the instance count once: the module keeps
  a per-item tally of relics that left a bag there); +4 per seal-stone
  (`barrowtakers:seal_broken`, the seal's onDeath). Capped at 100.
- **R33 stages:** Sleeping 0, Stirring 25, Waking 50, Risen 75, Wrath 100.
  The stage only rises; each stage entered sends its system line to
  everyone inside and the broadcast `barrows:stage` `{ stage, name }`
  (the stinger, M6).
- **R34 rising:** as each stage from Stirring begins, and then every
  45 s (Stirring), 30 s (Waking) or 20 s (Risen, Wrath) while a player is
  inside, the map's wight rises from each of the 2, 3 or 4 graves nearest
  to any player, up to 12, 18 or 24 risen alive, with a
  `barrowtakers:fx_grave_rise` burst. Reaching Risen spawns the guardian
  at its spot, once per instance.
- **Wake bar:** `barrows:wake` `{ wake, stage }` (stage -1 outside a
  barrow) goes to each player inside on change and on arrival.
- Admin: `barrows:wake <player | instance key> <0-100>`.

`ctx.use('barrows')`: `barrow(instance)`, `wake`, `stage`, `highest`,
`risen(instance)`, `change(instance, delta)`, `set(instance, value)`.

## Config

| Field | Default | Meaning |
|-------|---------|---------|
| `wakeEveryMs` | 9000 | Time per +1 Wake while occupied. |
| `wakePerRelic` | 2 | Wake per relic first lifted. |
| `wakePerSeal` | 4 | Wake per seal-stone broken. |
| `rising` | R34 | Per stage: `everyMs`, `graves`, `cap`. |
