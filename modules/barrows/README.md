# barrows

Barrowtakers' barrows: Wake, stages, rising dead, guardians, Wrath,
death drops, run summaries and the charter check (`docs/design.md`,
R31-R41). It grows issue by issue; what it has now:

- The `grave` entity type: a spot wights rise from (no props).
- The `barrow` map property: `tier`, `king`, `guardian`, `guardianSpot`,
  `throneSpot`, an optional `twin`, `entry`, `wight` and `earthfall` (a list of `{ x, y, floor }`).
- **R31 Wake:** per barrow instance, in the module's store under
  `wake:<instance key>`, from `instances:opened` until the instance is
  closed or released (a new copy starts at 0).
- **R32:** +1 every 24 s while a player is inside; +2 per relic picked up
  (relics a player dropped in the instance count once: the module keeps
  a per-item tally of relics that left a bag there); +4 per seal-stone
  (`barrowtakers:seal_broken`, the seal's onDeath). Capped at 100.
- **R40 charter check:** a Downs mouth is a trigger named
  `<barrow>_mouth` running `barrowtakers:barrow_mouth`, which calls
  `enterMouth`: a taker whose flag `charter_tier` is below the barrow's
  `tier` hears "Your charter does not run that far, taker." and stays
  out; otherwise they go to the barrow map's `entry` spot (its instance
  policy picks the copy). A mouth whose map does not exist yet still checks the charter
  against the tier in the Downs map's `mouths` property, then says
  "This barrow is not open."
- **R12 Whispering:** every 30 s (on the instance's beat), +1 per stack
  of `barrowtakers:curse_whispering` on the players inside. The curses
  module keeps those stacks (none under a Wax Plug).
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
- **R35 Wrath:** reaching Wrath spawns the map's king at the throne spot
  (once per instance) and puts the `earthfallTile` (default
  `barrowtakers:bt-tiles/11`) on every earthfall tile as an instance tile
  override for 90 s, then clears them; `barrows:earthfall` `{ sealed, x,
  y, floor }` fires both times. The king's death sets Wake to 60 and he
  never rises again in that instance. Kings fight with `king_think`
  (`scripts/kings.ts`). A barrow with a `twin` (`{ king, throneSpot }`,
  Twinbarrow) raises both kings at Wrath, and all of this happens only
  when the second of them dies (the twins fight with `twins_think` and
  drop their loot by `twin_fell`, `scripts/twins.ts`).
- **R38 death drops:** when a player dies in a barrow, every relic in
  their bag goes to the ground on the death tile, owned by their party
  (or them alone) for the ownership window; ground items decay after 10
  minutes (inventory config). Nothing else drops. Picking them up again
  adds no Wake (they count as dropped).
- **R39 run summary:** a taker who leaves by the mouth (not by dying)
  with relics fires `barrows:carriedOut` `{ barrow, player, relics,
  items, stage }` (the run's highest stage) on the instance they arrive in. When the last taker is out,
  everyone who took part gets one summary in chat (each member's relics
  and groats value, highest Wake, length), if anything came out.
  With the quests module, each carry-out also counts the relics on the
  custom objective `carry_out_<barrow>` (`carry_out_brinebarrow`), and
  once on `carry_out_risen` when the run's barrow reached Risen
  (q_hush_bounty).
- **Wake bar:** `barrows:wake` `{ wake, stage }` (stage -1 outside a
  barrow) goes to each player inside on change and on arrival.
- **R37 party scaling:** on `npc:spawned` in a barrow instance, a
  `barrow`-faction NPC (not the Claimant, config `unscaled`) gets a
  health modifier of +25% per player inside beyond the first, and full
  health. NPCs placed when the instance opens, before anyone is in, are
  not scaled.
- **R46 the Laying:** in a barrow whose property has a `lid` spot (the
  Long Barrow) the king cannot die. On the hit that takes him under 25%
  (config `laying.kneelBelow`) he kneels on the free tile beside the
  Lid for 30 s with the `barrowtakers:kneeling` status, and a combat
  rule forbids attacks on him and by him. `lay(instance, player)` (the
  Lid's dialogue, `scripts/saelred.ts`) lays him if the taker has every
  flag in `laying.names`: he despawns, `loot_saelred` drops, every taker
  inside gets `laid_saelred` and a count of the custom objective
  `laid_saelred`, and Wake goes to 60. Otherwise he rises at 50% when
  the 30 s end. Killed outright, he gets up at his throne a second
  later at 50%. `barrows:kneeling` `{ npc, kneeling, laid }` fires each
  time.
- Admin: `barrows:wake <player | instance key> <0-100>`; `barrows:kneel
  <player>` (the king kneels) and `barrows:lay <player>` (speak the
  names) for captures.

`ctx.use('barrows')`: `barrow(instance)`, `wake`, `stage`, `highest`,
`king(instance)`, `sealed(instance)`, `risen(instance)`, `change(instance, delta)`, `set(instance, value)`, `kneeling(instance)`, `knowsNames(player)`, `lay(instance, player)`.

## Config

| Field | Default | Meaning |
|-------|---------|---------|
| `wakeEveryMs` | 24000 | Time per +1 Wake while occupied. |
| `whisperEveryMs` | 30000 | Time per +1 Wake per Whispering stack inside (R12). |
| `wakePerRelic` | 2 | Wake per relic first lifted. |
| `wakePerSeal` | 4 | Wake per seal-stone broken. |
| `earthfallMs` | 90000 | How long earthfall seals the way out. |
| `wakeAfterKing` | 60 | Wake after the king dies. |
| `rising` | R34 | Per stage: `everyMs`, `graves`, `cap`. |
