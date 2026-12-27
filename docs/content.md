# Barrowtakers: content list

Every piece of content the game ships, with its id. Ids are
`barrowtakers:<name>`; the tables give the `<name>` part in the first
column where the header says so, and full ids elsewhere. Rules (R1-R47)
are in `docs/design.md`. Each row says which milestone adds it.

Currency: **groats**. Item values are in groats.

## Maps

| Id | Name | Size (tiles) | Floors | Contents | Milestone |
|----|------|--------------|--------|----------|-----------|
| `barrowtakers:marrowby` | Marrowby | 64 x 56 | 0 | Lychgate (spawn and respawn), Market Cross (open square for trading), the Drowned Lamb (Tallow), Saltwell chapel (Hessel, 4 cleansing circles, chapel tiles tagged `saltwell`), Quennell's Antiquities, Gessop's charm stall, Cray's smithy, Reeve's Hall, Brother Amis at the Lychgate, Old Pell on the Cross, east gate to the Downs | M1 (Lychgate, Cross, Lamb, Saltwell, Hall, gate); M2 (the rest) |
| `barrowtakers:downs` | Saltmarsh Downs | 128 x 96 | 0 | Chalk road from Marrowby, salt marsh (move cost 1.5, tag `marsh`) in the south, six barrow mouths (triggers `<barrow>_mouth` that check the charter, R40), adders on the chalk, marsh-hounds in the marsh, the Takers' Stone (a waymark with the charter's rules) | M1 (road and Brinebarrow mouth); M2 (all mouths, Reedbarrow); M4 (hounds) |
| `barrowtakers:brinebarrow` | Brinebarrow | 48 x 40 | 0, -1 | Mouth, entry hall, earthfall band, 6 rooms on 0 and 5 on -1, 14 graves, 9 cists, 3 seal-stones, guardian spot, the Salt Throne | M1 |
| `barrowtakers:reedbarrow` | Reedbarrow | 48 x 48 | 0, -1 | Half-flooded: water tiles (move cost 2, tag `water`) in the lower rooms; 16 graves, 10 cists, 3 seal-stones, the Reed Bower throne | M2 |
| `barrowtakers:houndbarrow` | Houndbarrow | 56 x 48 | 0, -1 | Kennels: long runs and pens; 18 graves, 11 cists, 4 seal-stones, the Kennel Throne | M4 |
| `barrowtakers:ashbarrow` | Ashbarrow | 56 x 48 | 0, -1 | Burned halls, ash tiles (move cost 1.25); Wenna's shrine (trigger `wenna_shrine`) on -1; the sealed vault (seal-stone) with the Hasket ledger; the Hearth Throne | M4 |
| `barrowtakers:twinbarrow` | Twinbarrow | 64 x 48 | 0, -1 | Two mirrored wings meeting at the Twin Thrones; 20 graves, 12 cists, 4 seal-stones | M5 |
| `barrowtakers:long_barrow` | The Long Barrow | 32 x 96 | 0, -1, -2 | A long narrow mound: processional way on 0, the court on -1, the Lid chamber on -2 with the Lid (dialogue object) and Saelred's coffin; trigger `lid_reached`; 24 graves, 12 cists, 4 seal-stones | M5 |

Every barrow map has: map property `barrow` (tier 1-3, king NPC,
guardian NPC, guardian spot, throne spot, entry spot, earthfall tile list); `grave`
entities (spawn points read by the barrows module); `npc_spawner`s for
its critters and wights at Sleeping; one cist spawner per cist (count 1,
no respawn); seal-stones (count 1, no respawn); a mouth portal back to
the Downs; instance policy `perParty`.

## NPCs and monsters

Levels are NPC levels for stats. "Health x" means a multiplier on the
level's normal health (a `bonus`). Barrow creatures set their own
attributes in content (wights are low on might and swing every 2 s, so a
level 1 taker can take one alone); the M7 balance pass checks them. Barrow creatures are faction
`barrow`; Downs creatures `wild` (hostile to players); town `town`;
objects `objects` (hostile to nobody, attackable).

### Town and story NPCs

| Id | Name | Faction | Behaviour | Stats sketch | Loot | Where | Milestone |
|----|------|---------|-----------|--------------|------|-------|-----------|
| `barrowtakers:reeve_hasket` | Reeve Osric Hasket | town | Stands, not attackable | - | - | Reeve's Hall | M1 |
| `barrowtakers:mother_hessel` | Mother Hessel | town | Stands, not attackable | - | - | Saltwell chapel | M1 |
| `barrowtakers:corvin_tallow` | Corvin Tallow | town | Stands, not attackable | - | - | Drowned Lamb | M1 |
| `barrowtakers:ilberd_quennell` | Ilberd Quennell | town | Stands, not attackable | - | - | Quennell's Antiquities | M1 |
| `barrowtakers:nan_gessop` | Nan Gessop | town | Stands, not attackable | - | - | Market Cross stall | M2 |
| `barrowtakers:tobin_cray` | Tobin Cray | town | Stands, not attackable | - | - | Smithy | M2 |
| `barrowtakers:brother_amis` | Brother Amis | town | Patrols the Lychgate yard (wander 2), not attackable | - | - | Lychgate | M2 |
| `barrowtakers:old_pell` | Old Pell | town | Wanders 2 on the Cross, not attackable | - | - | Market Cross | M2 |
| `barrowtakers:wenna` | Wenna, the barrow-wife | town | Stands, not attackable; appears in Ashbarrow at the shrine and in the Long Barrow at the Lid | - | - | Ashbarrow -1, Long Barrow -2 | M4 |
| `barrowtakers:the_lid` | The Lid | objects | Not attackable; dialogue only (the Laying) | - | - | Long Barrow -2 | M5 |

### Downs

| Id | Name | Faction | Behaviour | Stats sketch | Loot | Where | Milestone |
|----|------|---------|-----------|--------------|------|-------|-----------|
| `barrowtakers:downs_adder` | Downs Adder | wild | Aggro 2, wander 4, leash 8 | L2, health x0.6, xp 10 | `barrowtakers:loot_downs` | Chalk near the road | M2 |
| `barrowtakers:marsh_hound` | Marsh-Hound | wild | Aggro 5, wander 6, leash 12, speed 300 ms | L6, xp 35 | `barrowtakers:loot_downs` | South marsh | M4 |

### Barrow creatures

| Id | Name | Faction | Behaviour | Stats sketch | Loot | Where | Milestone |
|----|------|---------|-----------|--------------|------|-------|-----------|
| `barrowtakers:shore_crab` | Shore Crab | barrow | Wander 2, fights back, no aggro | L1, health x0.5, xp 6 | `barrowtakers:loot_critter` | Brinebarrow (Sleeping spawners) | M1 |
| `barrowtakers:brine_wight` | Brine-Wight | barrow | Aggro 5, leash 14, speed 550 ms; skill wight_grasp | L3, xp 18 | `barrowtakers:loot_dead_t1` | Brinebarrow (spawners, rising) | M1 |
| `barrowtakers:salt_guardian` | Salt Guardian | barrow | Aggro 6, leash 20, speed 500 ms; skills wight_grasp, king_salt_spray | L5, health x3, xp 90 | `barrowtakers:loot_guardian_t1` | Brinebarrow guardian spot | M1 |
| `barrowtakers:hrothmund_risen` | Hrothmund the Salt-King | barrow | Aggro 10, no leash, speed 500 ms; think script `king_think` (salt spray every 8 s, summons 2 brine-wights at 50%) | L7, health x6, xp 300 | `barrowtakers:loot_hrothmund` | Salt Throne (Wrath) | M1 |
| `barrowtakers:mound_rat` | Mound Rat | barrow | Wander 3, fights back | L2, health x0.5, xp 8 | `barrowtakers:loot_critter` | Reedbarrow | M2 |
| `barrowtakers:reed_drowner` | Reed Drowner | barrow | Aggro 6, leash 14, speed 550 ms, attack range 3; skill drowner_pull | L4, xp 24 | `barrowtakers:loot_dead_reed` | Reedbarrow | M2 |
| `barrowtakers:reed_guardian` | Reed Guardian | barrow | Aggro 6, leash 20; skills drowner_pull, wight_grasp | L6, health x3, xp 110 | `barrowtakers:loot_guardian_reed` | Reedbarrow guardian spot | M2 |
| `barrowtakers:aelfrun_risen` | Aelfrun the Reed Queen | barrow | Aggro 10, no leash; `king_think` (reed_drown every 10 s: first pulls the farthest player within 10 tiles to her side, then drowns the circle around them) | L8, health x6, xp 360 | `barrowtakers:loot_aelfrun` | Reed Bower (Wrath) | M2 |
| `barrowtakers:barrow_hound` | Barrow Hound | barrow | Aggro 6, leash 16, speed 300 ms; skill hound_bite | L7, health x0.7, xp 30 | `barrowtakers:loot_critter` | Houndbarrow | M4 |
| `barrowtakers:hound_wight` | Hound-Wight | barrow | Aggro 6, leash 14, speed 500 ms; skill wight_grasp | L8, xp 45 | `barrowtakers:loot_dead_t2` | Houndbarrow | M4 |
| `barrowtakers:kennel_guardian` | Kennel Guardian | barrow | Aggro 8, leash 20; skills hound_howl, hound_bite | L10, health x3, xp 220 | `barrowtakers:loot_guardian_t2` | Houndbarrow guardian spot | M4 |
| `barrowtakers:cyneward_risen` | Cyneward the Hound-Lord | barrow | Aggro 12, no leash; `king_think` (hound_howl every 12 s; with each howl he leaps to the side of the living player with the least health within 12 tiles and fights them) | L12, health x6, xp 700 | `barrowtakers:loot_cyneward` | Kennel Throne (Wrath) | M4 |
| `barrowtakers:ash_moth` | Ash Moth | barrow | Wander 4, aggro 3, flees at 30% | L7, health x0.5, xp 20 | `barrowtakers:loot_critter` | Ashbarrow | M4 |
| `barrowtakers:ash_husk` | Ash Husk | barrow | Aggro 5, leash 14, speed 550 ms; skill husk_flare | L9, xp 50 | `barrowtakers:loot_dead_ash` | Ashbarrow | M4 |
| `barrowtakers:hearth_guardian` | Hearth Guardian | barrow | Aggro 8, leash 20; skills husk_flare, ash_burst | L11, health x3, xp 250 | `barrowtakers:loot_guardian_ash` | Ashbarrow guardian spot | M4 |
| `barrowtakers:eadric_risen` | Eadric Ashhand | barrow | Aggro 12, no leash; `king_think` (ash_burst every 9 s, leaves burning tiles as particles only) | L13, health x6, xp 800 | `barrowtakers:loot_eadric` | Hearth Throne (Wrath) | M4 |
| `barrowtakers:twin_shade` | Twin Shade | barrow | Aggro 6, leash 14; on spawn a second twin shade spawns beside it (`shade_pair`) | L12, health x0.6, xp 40 | `barrowtakers:loot_critter` | Twinbarrow | M5 |
| `barrowtakers:mirror_wight` | Mirror-Wight | barrow | Aggro 6, leash 14; skill wight_grasp | L13, xp 70 | `barrowtakers:loot_dead_t3` | Twinbarrow | M5 |
| `barrowtakers:twin_guardian` | Twin Guardian | barrow | Aggro 8, leash 20; skill twin_swap | L15, health x3, xp 400 | `barrowtakers:loot_guardian_t3` | Twinbarrow guardian spot | M5 |
| `barrowtakers:osred_risen` | Osred, the Elder Twin | barrow | Aggro 12, no leash; `twins_think` (swaps places with Oswy every 15 s; heals to match Oswy if more than 20% apart) | L16, health x5, xp 700 | `barrowtakers:loot_twins` (on the second twin's death) | Twin Thrones (Wrath) | M5 |
| `barrowtakers:oswy_risen` | Oswy, the Younger Twin | barrow | As Osred | L16, health x5, xp 700 | `barrowtakers:loot_twins` (on the second twin's death) | Twin Thrones (Wrath) | M5 |
| `barrowtakers:lid_crawler` | Lid-Crawler | barrow | Aggro 4, leash 12, speed 350 ms; skill hound_bite | L13, health x0.6, xp 45 | `barrowtakers:loot_critter` | Long Barrow | M5 |
| `barrowtakers:unburied_courtier` | Unburied Courtier | barrow | Aggro 6, leash 14; skill wight_grasp | L15, xp 90 | `barrowtakers:loot_dead_long` | Long Barrow | M5 |
| `barrowtakers:steward_shade` | The Steward's Shade | barrow | Aggro 8, leash 20; skills wight_grasp, saelred_knock | L16, health x3, xp 500 | `barrowtakers:loot_guardian_long` | Long Barrow guardian spot | M5 |
| `barrowtakers:saelred_unburied` | Saelred the Unburied | barrow | Aggro 14, no leash; `saelred_think` (saelred_knock every 10 s, summons 2 courtiers at 75% and 50%, kneels at 25% per R46) | L18, health x30, xp 1500 | `barrowtakers:loot_saelred` | The Lid chamber (Wrath) | M5 |
| `barrowtakers:claimant` | The Claimant | barrow | No aggro radius; `claimant_think` chases its carrier only; walks at 1.25x a player's tile time; skill claimant_touch | Level carrier + 2, health x3 (set at spawn), xp 0 | `barrowtakers:loot_claimant` | Wherever a carrier's Ward hits 0 | M2 |

### Objects

| Id | Name | Faction | Behaviour | Stats sketch | Loot | Where | Milestone |
|----|------|---------|-----------|--------------|------|-------|-----------|
| `barrowtakers:cist_brine` | Grave-Goods Cist | objects | Does not move or attack; attackable; corpse 1 s | L1, health 20, defense 0 | `barrowtakers:loot_cist_brine` | Brinebarrow | M1 |
| `barrowtakers:cist_reed` | Grave-Goods Cist | objects | As above | health 25 | `barrowtakers:loot_cist_reed` | Reedbarrow | M2 |
| `barrowtakers:cist_hound` | Grave-Goods Cist | objects | As above | health 40 | `barrowtakers:loot_cist_hound` | Houndbarrow | M4 |
| `barrowtakers:cist_ash` | Grave-Goods Cist | objects | As above | health 40 | `barrowtakers:loot_cist_ash` | Ashbarrow | M4 |
| `barrowtakers:cist_hearth` | Grave-Goods Cist | objects | As `cist_ash`; on death `quest_drop` (Wenna's comb) | health 40 | `barrowtakers:loot_cist_ash` | Ashbarrow, the Hearth Throne room | M4 |
| `barrowtakers:cist_twin` | Grave-Goods Cist | objects | As above | health 60 | `barrowtakers:loot_cist_twin` | Twinbarrow | M5 |
| `barrowtakers:cist_long` | Grave-Goods Cist | objects | As above | health 60 | `barrowtakers:loot_cist_long` | Long Barrow | M5 |
| `barrowtakers:seal_stone` | Seal-Stone | objects | Does not move or attack; attackable; blocks its tile; on death `seal_broken` (Wake +4) | health 60 (x tier) | none (the vault behind holds cists) | Every barrow | M1 |
| `barrowtakers:hasket_seal` | Hasket Seal | objects | As `seal_stone`; on death `hasket_seal_broken` (Wake +4 and `quest_drop`: the Hasket ledger) | health 60 | none | Ashbarrow, the Hasket vault's door | M4 |

## Items

Weights for relics are curse weights (R16), not carry weight. Every
relic's description names its king. Tier and cleanse rank per
`docs/design.md`, Progression and economy.

### Cursed relics

Tags on every row: `relic`, `cursed`, the family, `weight<N>`,
`grasping` where marked, `rank<N>` where the rank is above 0,
`whispers:<Name>` where it holds a name, and `regalia` (or `crown` for
crown halves) where it holds none. "Name" is the king's name the relic whispers
when first cleansed (R29); its flag is `name_<relic>`.

| Id | Name | Family | Weight | Rank | Grasping | Value | Whispered name | Source | Milestone |
|----|------|--------|--------|------|----------|-------|----------------|--------|-----------|
| `barrowtakers:brine_torc` | Tide-Torc | Brine | 1 | 0 | | 40 | Saltfather | Brinebarrow cists | M1 |
| `barrowtakers:gull_brooch` | Gull Brooch | Leaden | 1 | 0 | | 35 | Gull-Counter | Brinebarrow cists | M1 |
| `barrowtakers:whalebone_comb` | Whalebone Comb | Gnawing | 1 | 0 | | 30 | Hroth | Brinebarrow cists | M1 |
| `barrowtakers:drowned_cup` | Drowned Cup | Feeble | 1 | 0 | | 45 | Wavebreaker | Brinebarrow cists | M1 |
| `barrowtakers:sea_glass_eye` | Sea-Glass Eye | Wightsworn | 1 | 0 | | 50 | First of the Shore | Brinebarrow cists, guardian | M1 |
| `barrowtakers:reed_circlet` | Reed Circlet | Whispering | 1 | 0 | | 45 | Aelf | Reedbarrow cists | M2 |
| `barrowtakers:otter_pin` | Otter Pin | Gnawing | 1 | 0 | | 35 | Reed-Mother | Reedbarrow cists | M2 |
| `barrowtakers:eel_bangle` | Eel Bangle | Brine | 1 | 0 | | 30 | She Under Water | Reedbarrow cists | M2 |
| `barrowtakers:heron_quill` | Heron Quill | Feeble | 1 | 0 | | 40 | the Quiet Queen | Reedbarrow cists | M2 |
| `barrowtakers:silt_mirror` | Silt Mirror | Leaden | 1 | 0 | | 50 | Aelfrun Who Waited | Reedbarrow cists, guardian | M2 |
| `barrowtakers:hound_collar` | Hound-Lord's Collar | Wightsworn | 2 | 8 | | 120 | Cyne | Houndbarrow cists | M4 |
| `barrowtakers:fang_necklace` | Fang Necklace | Gnawing | 2 | 8 | | 100 | Pack-Father | Houndbarrow cists | M4 |
| `barrowtakers:bone_whistle` | Bone Whistle | Whispering | 2 | 8 | | 110 | Caller of Nine | Houndbarrow cists | M4 |
| `barrowtakers:iron_leash` | Iron Leash | Leaden | 2 | 8 | | 130 | Warden of the Gate | Houndbarrow cists | M4 |
| `barrowtakers:hunt_horn` | Hunting Horn | Feeble | 2 | 8 | | 140 | Cyneward Who Ran | Houndbarrow cists, guardian | M4 |
| `barrowtakers:ash_ring` | Ash Ring | Gnawing | 2 | 8 | | 100 | Ead | Ashbarrow cists | M4 |
| `barrowtakers:ember_bowl` | Ember Bowl | Brine | 2 | 8 | | 110 | Hearth-Keeper | Ashbarrow cists | M4 |
| `barrowtakers:char_knife` | Charred Knife | Feeble | 2 | 8 | | 120 | Ashhand | Ashbarrow cists | M4 |
| `barrowtakers:cinder_beads` | Cinder Beads | Whispering | 2 | 8 | | 130 | the Burned Oath | Ashbarrow cists | M4 |
| `barrowtakers:smoke_glass` | Smoke-Glass | Leaden | 2 | 8 | | 140 | Eadric Unforgiven | Ashbarrow cists, guardian | M4 |
| `barrowtakers:twin_rings` | Twinned Rings | Whispering | 3 | 18 | | 260 | Os | Twinbarrow cists | M5 |
| `barrowtakers:split_coin` | Split Coin | Feeble | 3 | 18 | | 220 | the Halves | Twinbarrow cists | M5 |
| `barrowtakers:brother_blade` | Brother-Blade | Wightsworn | 3 | 18 | yes | 320 | Born Together | Twinbarrow cists, guardian | M5 |
| `barrowtakers:shared_cup` | Shared Cup | Brine | 3 | 18 | | 240 | Osred-and-Oswy | Twinbarrow cists | M5 |
| `barrowtakers:two_faced_mask` | Two-Faced Mask | Leaden | 3 | 18 | | 280 | Who Buried Whom | Twinbarrow cists | M5 |
| `barrowtakers:nail_bracelet` | Coffin-Nail Bracelet | Gnawing | 3 | 18 | | 260 | Sael | Long Barrow cists | M5 |
| `barrowtakers:lid_tablet` | Scratched Lid-Board | Whispering | 3 | 18 | | 300 | Still Breathing | Long Barrow cists | M5 |
| `barrowtakers:last_breath_flask` | Last-Breath Flask | Brine | 3 | 18 | | 240 | the Steward's King | Long Barrow cists | M5 |
| `barrowtakers:unrung_bell` | Unrung Bell | Wightsworn | 3 | 18 | | 280 | Saelred Who Knocked | Long Barrow cists | M5 |
| `barrowtakers:burial_chain` | Burial Chain | Leaden | 3 | 18 | yes | 320 | King Under the Lid | Long Barrow cists, guardian | M5 |
| `barrowtakers:hrothmund_helm` | Salt-King's Helm | Brine | 3 | 18 | yes | 400 | none (regalia) | Hrothmund at Wrath | M1 |
| `barrowtakers:aelfrun_veil` | Drowned Veil | Whispering | 3 | 18 | yes | 400 | none (regalia) | Aelfrun at Wrath | M2 |
| `barrowtakers:cyneward_spear` | Hound-Lord's Spear | Wightsworn | 3 | 18 | yes | 420 | none (regalia) | Cyneward at Wrath | M4 |
| `barrowtakers:eadric_gauntlet` | Ashhand Gauntlet | Gnawing | 3 | 18 | yes | 420 | none (regalia) | Eadric at Wrath | M4 |
| `barrowtakers:twin_circlets` | Twin Circlets | Whispering | 3 | 18 | yes | 450 | none (regalia) | the Twins at Wrath | M5 |
| `barrowtakers:crown_half_sun` | Crown of the Unburied, sun half | Wightsworn | 4 | 28 | yes | 600 | none | Saelred laid | M5 |
| `barrowtakers:crown_half_moon` | Crown of the Unburied, moon half | Whispering | 4 | 28 | yes | 600 | none | Saelred laid | M5 |

### Clean relics

One clean twin per cursed relic, id `<relic>_clean`, same name with
"(cleansed)", same value, tags `relic`, `clean` and the king
(`hrothmund`, `aelfrun`, `cyneward`, `eadric`, `twins`, `saelred`). Made
only by cleansing (R15, R27). Added in the same milestone as their
cursed relic. The 37 ids are:

`barrowtakers:brine_torc_clean`, `barrowtakers:gull_brooch_clean`,
`barrowtakers:whalebone_comb_clean`, `barrowtakers:drowned_cup_clean`,
`barrowtakers:sea_glass_eye_clean`, `barrowtakers:reed_circlet_clean`,
`barrowtakers:otter_pin_clean`, `barrowtakers:eel_bangle_clean`,
`barrowtakers:heron_quill_clean`, `barrowtakers:silt_mirror_clean`,
`barrowtakers:hound_collar_clean`, `barrowtakers:fang_necklace_clean`,
`barrowtakers:bone_whistle_clean`, `barrowtakers:iron_leash_clean`,
`barrowtakers:hunt_horn_clean`, `barrowtakers:ash_ring_clean`,
`barrowtakers:ember_bowl_clean`, `barrowtakers:char_knife_clean`,
`barrowtakers:cinder_beads_clean`, `barrowtakers:smoke_glass_clean`,
`barrowtakers:twin_rings_clean`, `barrowtakers:split_coin_clean`,
`barrowtakers:brother_blade_clean`, `barrowtakers:shared_cup_clean`,
`barrowtakers:two_faced_mask_clean`, `barrowtakers:nail_bracelet_clean`,
`barrowtakers:lid_tablet_clean`, `barrowtakers:last_breath_flask_clean`,
`barrowtakers:unrung_bell_clean`, `barrowtakers:burial_chain_clean`,
`barrowtakers:hrothmund_helm_clean`, `barrowtakers:aelfrun_veil_clean`,
`barrowtakers:cyneward_spear_clean`, `barrowtakers:eadric_gauntlet_clean`,
`barrowtakers:twin_circlets_clean`, `barrowtakers:crown_half_sun_clean`,
`barrowtakers:crown_half_moon_clean`.

### Gear

| Id | Name | Kind | Slot / use | Effect or stats | Source | Value | Milestone |
|----|------|------|------------|-----------------|--------|-------|-----------|
| `barrowtakers:iron_spade` | Iron Spade | weapon (Spade) | main_hand | attack +3 | Starting kit (Spade) | 10 | M2 |
| `barrowtakers:barrow_mattock` | Barrow Mattock | weapon (Spade) | main_hand | attack +8, might +1 | Cray, guardian t2 | 150 | M4 |
| `barrowtakers:kingsbane_spade` | Kingsbane Spade | weapon (Spade) | main_hand | attack +14, might +2 | Cray, kings t3 | 520 | M5 |
| `barrowtakers:handbell` | Handbell | weapon (Bell) | main_hand | attack +2, focus +10 | Starting kit (Bell) | 10 | M2 |
| `barrowtakers:lych_bell` | Lych Bell | weapon (Bell) | main_hand | attack +6, focus +25, nerve +1 | Cray, guardian t2 | 150 | M4 |
| `barrowtakers:tenor_bell` | Tenor Bell | weapon (Bell) | main_hand | attack +10, focus +40, nerve +2 | Cray, kings t3 | 520 | M5 |
| `barrowtakers:leather_sling` | Leather Sling | weapon (Sling) | main_hand; basic attack range 5 (callings module arms Sling players with range 5) | attack +3 | Starting kit (Sling) | 10 | M2 |
| `barrowtakers:gutstring_sling` | Gutstring Sling | weapon (Sling) | main_hand | attack +8, wit +1 | Cray, guardian t2 | 150 | M4 |
| `barrowtakers:bone_sling` | Bone Sling | weapon (Sling) | main_hand | attack +13, wit +2 | Cray, kings t3 | 520 | M5 |
| `barrowtakers:coffin_lid_buckler` | Coffin-Lid Buckler | shield | off_hand | defense +5 | Cray, guardian t2 | 140 | M4 |
| `barrowtakers:waxed_jerkin` | Waxed Jerkin | armour | chest | defense +2, health +10 | Starting kit (all) | 8 | M2 |
| `barrowtakers:takers_coat` | Taker's Coat | armour | chest | defense +5, health +30 | Cray, guardian t1/t2 | 120 | M2 |
| `barrowtakers:barrowmail` | Barrowmail | armour | chest | defense +9, health +60 | Cray, kings t2/t3 | 450 | M5 |
| `barrowtakers:leather_cap` | Leather Cap | armour | head | defense +1 | Cray | 15 | M2 |
| `barrowtakers:iron_cap` | Iron Cap | armour | head | defense +3, health +15 | Cray, guardian t2 | 120 | M4 |
| `barrowtakers:gravewarden_helm` | Gravewarden Helm | armour | head | defense +6, ward +10 | Cray, kings t3 | 400 | M5 |
| `barrowtakers:marsh_boots` | Marsh Boots | armour | feet | defense +1 | Cray | 15 | M2 |
| `barrowtakers:hobnail_boots` | Hobnail Boots | armour | feet | defense +3, nerve +1 | Cray, guardian t2 | 120 | M4 |
| `barrowtakers:wightwalker_boots` | Wightwalker Boots | armour | feet | defense +5, nerve +2 | Cray, kings t3 | 400 | M5 |

Equipment slots: head, chest, feet, main_hand, off_hand, neck (R14).

### Charms

| Id | Name | Kind | Slot / use | Effect or stats | Source | Value | Milestone |
|----|------|------|------------|-----------------|--------|-------|-----------|
| `barrowtakers:lead_pin` | Lead Pin | charm | neck | Wards Leaden (R14) | Gessop | 70 | M2 |
| `barrowtakers:salt_knot` | Salt Knot | charm | neck | Wards Brine | Gessop | 60 | M2 |
| `barrowtakers:rowan_tooth` | Rowan Tooth | charm | neck | Wards Gnawing | Gessop | 70 | M2 |
| `barrowtakers:iron_nail` | Iron Nail | charm | neck | Wards Feeble | Gessop | 60 | M2 |
| `barrowtakers:blind_eye` | Blind Eye | charm | neck | Wards Wightsworn (no retargeting, no attack bonus) | Gessop | 80 | M2 |
| `barrowtakers:wax_plug` | Wax Plug | charm | neck | Wards Whispering | Gessop | 90 | M2 |

### Consumables and quest items

| Id | Name | Kind | Slot / use | Effect or stats | Source | Value | Milestone |
|----|------|------|------------|-----------------|--------|-------|-----------|
| `barrowtakers:grave_salt` | Grave-Salt | consumable, stack 10 | use: script `use_grave_salt` | Ward +25, then `salted` 10 min (R23) | Gessop, Claimant | 40 | M2 |
| `barrowtakers:tonic_small` | Hessel's Tonic | consumable, stack 10 | use: heal | Health +40 | Hessel, wight drops | 12 | M1 |
| `barrowtakers:tonic_large` | Hessel's Strong Tonic | consumable, stack 10 | use: heal | Health +120 | Hessel (from Act 2) | 35 | M4 |
| `barrowtakers:focus_draught` | Focus Draught | consumable, stack 10 | use | Focus +40 | Hessel | 15 | M2 |
| `barrowtakers:hound_tooth` | Barrow Hound Tooth | quest item, stack 20 | - | - | Barrow hounds (quest drop) | 0 | M4 |
| `barrowtakers:wenna_comb` | Wenna's Comb | quest item | - | - | Hearth Throne room cist (always while `barrowtakers:q_wennas_comb` is active) | 0 | M4 |
| `barrowtakers:hasket_ledger` | The Hasket Ledger | quest item | - | - | Ashbarrow sealed vault (while `barrowtakers:q_hasket_ledger` is active) | 0 | M4 |

## Loot tables

| Id | Drops (chance) | Used by |
|----|----------------|---------|
| `barrowtakers:loot_critter` | groats 1-3; nothing else | Shore crabs, mound rats, hounds, moths, shades, crawlers |
| `barrowtakers:loot_downs` | groats 2-5; tonic_small 10% | Adders, marsh-hounds |
| `barrowtakers:loot_dead_t1` | groats 3-8; tonic_small 15%; one Brinebarrow or Reedbarrow relic matching the map 4% | Brine-wights |
| `barrowtakers:loot_dead_reed` | As `loot_dead_t1`, with Reedbarrow's relics | Reed drowners |
| `barrowtakers:loot_dead_t2` | groats 8-16; tonic_small 20%; one Houndbarrow relic 4% | Hound-wights |
| `barrowtakers:loot_dead_ash` | As `loot_dead_t2`, with Ashbarrow's relics | Ash husks |
| `barrowtakers:loot_dead_t3` | groats 15-30; tonic_large 15%; one Twinbarrow relic 4% (non-grasping 0.8% each, the Brother-Blade 0.8%) | Mirror-wights |
| `barrowtakers:loot_dead_long` | As `loot_dead_t3`, with the Long Barrow's relics | Unburied courtiers |
| `barrowtakers:loot_cist_brine` | 1 roll: brine_torc 22, gull_brooch 22, whalebone_comb 22, drowned_cup 20, sea_glass_eye 14; groats 2-6 | Brinebarrow cists |
| `barrowtakers:loot_cist_reed` | 1 roll: reed_circlet 18, otter_pin 22, eel_bangle 22, heron_quill 22, silt_mirror 16; groats 2-6 | Reedbarrow cists |
| `barrowtakers:loot_cist_hound` | 1 roll: hound_collar 18, fang_necklace 22, bone_whistle 20, iron_leash 22, hunt_horn 18; groats 5-12 | Houndbarrow cists |
| `barrowtakers:loot_cist_ash` | 1 roll: ash_ring 22, ember_bowl 22, char_knife 20, cinder_beads 18, smoke_glass 18; groats 5-12 | Ashbarrow cists |
| `barrowtakers:loot_cist_twin` | 1 roll: twin_rings 20, split_coin 24, brother_blade 12, shared_cup 24, two_faced_mask 20; groats 10-20 | Twinbarrow cists |
| `barrowtakers:loot_cist_long` | 1 roll: nail_bracelet 22, lid_tablet 18, last_breath_flask 24, unrung_bell 22, burial_chain 14; groats 10-20 | Long Barrow cists |
| `barrowtakers:loot_guardian_t1` | always: the map's highest-value tier 1 relic; 1 roll: takers_coat 30, leather_cap 35, marsh_boots 35; groats 20-40 | Salt Guardian |
| `barrowtakers:loot_guardian_reed` | As `loot_guardian_t1` (always the silt_mirror) | Reed Guardian |
| `barrowtakers:loot_guardian_t2` | always: hunt_horn (Houndbarrow's highest-value relic); 1 roll: barrow_mattock 20, lych_bell 20, gutstring_sling 20, coffin_lid_buckler 15, iron_cap 13, hobnail_boots 12; groats 40-80 | Kennel Guardian |
| `barrowtakers:loot_guardian_ash` | always: smoke_glass (Ashbarrow's highest-value relic); 1 roll: barrow_mattock 20, lych_bell 20, gutstring_sling 20, coffin_lid_buckler 15, iron_cap 13, hobnail_boots 12; groats 40-80 | Hearth Guardian |
| `barrowtakers:loot_guardian_t3` | always: brother_blade (Twinbarrow's grasping relic); 1 roll: barrowmail 30, gravewarden_helm 35, wightwalker_boots 35; groats 80-150 | Twin Guardian |
| `barrowtakers:loot_guardian_long` | As `loot_guardian_t3`, always the burial_chain | The Steward's Shade |
| `barrowtakers:loot_hrothmund` | always: hrothmund_helm; takers_coat 50%; groats 60-100 | Hrothmund |
| `barrowtakers:loot_aelfrun` | always: aelfrun_veil; takers_coat 50%; groats 60-100 | Aelfrun |
| `barrowtakers:loot_cyneward` | always: cyneward_spear; barrowmail 25%; groats 120-200 | Cyneward |
| `barrowtakers:loot_eadric` | always: eadric_gauntlet; barrowmail 25%; groats 120-200 | Eadric |
| `barrowtakers:loot_twins` | dropped once, where the second twin dies (script `twin_fell`; neither twin has a `loot` of his own): twin_circlets; 1 roll: kingsbane_spade, tenor_bell, bone_sling equal; groats 200-300 | Osred and Oswy |
| `barrowtakers:loot_saelred` | dropped by the barrows module when he is laid (he has no `loot` of his own and never dies): one of crown_half_sun or crown_half_moon (50/50); groats 300-400 | Saelred, when laid |
| `barrowtakers:loot_saelred_gear` | dropped with `loot_saelred`: 1 roll: kingsbane_spade, tenor_bell, bone_sling, barrowmail equal | Saelred, when laid |
| `barrowtakers:loot_claimant` | always: grave_salt 1 | The Claimant |

Quest drops (hound_tooth, wenna_comb, hasket_ledger) are given by the
`quest_drop` script to players with the quest active, not through loot
tables, so every party member gets their own: each player in the barrow's
copy with the quest active gets one when a barrow hound dies (up to 8
teeth), when the Hearth Throne room's cist (`cist_hearth`) breaks, or when
the Hasket vault's seal (`hasket_seal`) breaks, with the line "You find
<item>." Quests whose item must stay in the bag until turn-in collect it
with `take: false`, and the giver's dialogue takes it.

## Skills and status effects

### Calling skills

Damage is "base + scale x attack" through the engine's skill damage
formula.

| Id | Name | Cost / cooldown | Targeting and shape | Effect | Learned from | Milestone |
|----|------|-----------------|---------------------|--------|--------------|-----------|
| `barrowtakers:spadework` | Spadework | 8 focus / 4 s | entity, range 1, single | 8 + 0.8 x attack | Spade, level 1 | M2 |
| `barrowtakers:shore_up` | Shore Up | 12 focus / 15 s | self | `shored` 8 s | Spade, level 3 | M2 |
| `barrowtakers:bury` | Bury | 15 focus / 18 s | entity, range 1, single | 6 + 0.5 x attack, `buried` 2 s | Spade, level 6 | M2 |
| `barrowtakers:earthbreaker` | Earthbreaker | 25 focus / 12 s | direction, cone length 3 | 12 + 0.9 x attack | Spade, level 10 | M2 |
| `barrowtakers:toll` | Toll | 12 focus / 6 s | self, circle radius 2, allies | heal 10 + 0.6 x attack | Bell, level 1 | M2 |
| `barrowtakers:knell` | Knell | 14 focus / 14 s | entity, range 5, circle radius 1 | 6 + 0.5 x attack, `knelled` 1.5 s | Bell, level 3 | M2 |
| `barrowtakers:hush` | Hush | 20 focus / 120 s, cast 1.5 s | self | `requires` `can_hush`; script `hush`: Wake -8 (R36) | Bell, level 6 | M2 |
| `barrowtakers:passing_bell` | Passing Bell | 30 focus / 90 s, cast 2 s | self, circle radius 3, allies | script `passing_bell`: Ward +10 to each ally hit | Bell, level 10 | M2 |
| `barrowtakers:sling_stone` | Sling Stone | 6 focus / 3 s | entity, range 6, projectile 70 ms per tile | 6 + 0.6 x attack | Sling, level 1 | M2 |
| `barrowtakers:pepper_shot` | Pepper Shot | 12 focus / 10 s | direction, cone length 3 | 4 + 0.3 x attack, `peppered` 6 s | Sling, level 3 | M2 |
| `barrowtakers:tripline` | Tripline | 14 focus / 16 s | tile, range 6, circle radius 1 | `tripped` 3 s | Sling, level 6 | M2 |
| `barrowtakers:volley` | Volley | 25 focus / 14 s, cast 1 s | tile, range 7, circle radius 2 | 10 + 0.7 x attack | Sling, level 10 | M2 |

### Monster skills

| Id | Name | Cost / cooldown | Targeting and shape | Effect | Learned from | Milestone |
|----|------|-----------------|---------------------|--------|--------------|-----------|
| `barrowtakers:wight_grasp` | Grasp of the Dead | - / 8 s | entity, range 1 | 4 + 0.4 x attack, `chilled` 4 s | Wights, guardians | M1 |
| `barrowtakers:king_salt_spray` | Salt Spray | - / 8 s | direction, cone length 3 | 10 + 0.8 x attack | Salt Guardian, Hrothmund | M1 |
| `barrowtakers:drowner_pull` | Drowner's Pull | - / 10 s | entity, range 3 | 3 + 0.3 x attack, `drowned` 2 s, script `pull_in` drags the target to the caster's side | Reed drowners, Reed Guardian | M2 |
| `barrowtakers:reed_drown` | Reed Drown | - / 10 s | tile, range 6, circle radius 2 | 8 + 0.6 x attack, `drowned` 2 s | Aelfrun | M2 |
| `barrowtakers:hound_bite` | Hound Bite | - / 6 s | entity, range 1 | 5 + 0.5 x attack, `bleeding` 6 s | Hounds, kennel guardian, lid-crawlers | M4 |
| `barrowtakers:hound_howl` | Howl of the Pack | - / 12 s, cast 1 s | self | summon 2 `barrowtakers:barrow_hound` | Kennel Guardian, Cyneward | M4 |
| `barrowtakers:husk_flare` | Husk Flare | - / 9 s | self, circle radius 1 | 5 + 0.5 x attack, `burning` 6 s | Ash husks, Hearth Guardian | M4 |
| `barrowtakers:ash_burst` | Ash Burst | - / 9 s, cast 1.5 s | tile, range 6, circle radius 2 | 12 + 0.8 x attack, `burning` 6 s | Hearth Guardian, Eadric | M4 |
| `barrowtakers:twin_swap` | Swap | - / 15 s | script `twin_swap`: swaps places with the nearest twin or guardian | - | Twin Guardian | M5 |
| `barrowtakers:saelred_knock` | The Knock | - / 10 s, cast 1.5 s | self, circle radius 2 | 14 + 0.8 x attack, `deafened` 2 s | Saelred, Steward's Shade | M5 |
| `barrowtakers:claimant_touch` | Claiming Touch | - / 3 s | entity, range 1 | 6 + 0.5 x attack; script `claim_touch`: Ward stays at 0 (no salt or bell can lift it above 0 while the Claimant lives) | The Claimant | M2 |

### Statuses

| Id | Name | Cost / cooldown | Targeting and shape | Effect | Learned from | Milestone |
|----|------|-----------------|---------------------|--------|--------------|-----------|
| `barrowtakers:curse_leaden` | Leaden | - | applied by curses module | stack (max 3); walking time +20% per stack (by the module, R7) | Leaden relics | M1 |
| `barrowtakers:curse_brine` | Brine | - | curses module | stack 3; max health mul -0.10 per stack | Brine relics | M1 |
| `barrowtakers:curse_gnawing` | Gnawing | - | curses module | stack 3; 1 damage per stack every 4 s, dealt by the module (it keeps the carrier in combat, so health does not regenerate) | Gnawing relics | M1 |
| `barrowtakers:curse_feeble` | Feeble | - | curses module | stack 3; attack mul -0.15 per stack | Feeble relics | M1 |
| `barrowtakers:curse_wightsworn` | Wightsworn | - | curses module | stack 3; attack mul +0.10 per stack; retargeting by the module (R11) | Wightsworn relics | M1 |
| `barrowtakers:curse_whispering` | Whispering | - | curses module | stack 3; no modifiers; Wake by the barrows module (R12) | Whispering relics | M2 |
| `barrowtakers:salted` | Salted | - | self | 10 min, no effect but blocks grave-salt (R23); persists | grave_salt | M2 |
| `barrowtakers:shored` | Shored Up | - | self | defense +6, 8 s | shore_up | M2 |
| `barrowtakers:buried` | Buried | - | - | prevents move and cast, 2 s | bury | M2 |
| `barrowtakers:knelled` | Knelled | - | - | prevents move and cast, 1.5 s | knell | M2 |
| `barrowtakers:peppered` | Peppered | - | - | attack mul -0.20, 6 s | pepper_shot | M2 |
| `barrowtakers:tripped` | Tripped | - | - | prevents move, 3 s | tripline | M2 |
| `barrowtakers:chilled` | Chilled | - | - | attack -2, 4 s, refresh | wight_grasp | M1 |
| `barrowtakers:drowned` | Drowning | - | - | prevents move, 2 s | drowner_pull, reed_drown | M2 |
| `barrowtakers:bleeding` | Bleeding | - | - | periodic 2 damage every 2 s, 6 s, stack 3 | hound_bite | M4 |
| `barrowtakers:burning` | Burning | - | - | periodic 3 damage every 2 s, 6 s, refresh | husk_flare, ash_burst | M4 |
| `barrowtakers:deafened` | Deafened | - | - | prevents cast, 2 s | saelred_knock | M5 |
| `barrowtakers:kneeling` | Kneeling | - | - | prevents move and cast, 30 s; the barrows module also forbids attacks on and by him (R46) | the Laying | M5 |

Curse statuses last 10 minutes and are refreshed by the curses module
every 10 s while their relics are carried; they do not persist (the
module re-applies them on entry, R6).

## Quests

Ids and summaries; stages, rewards and flags in full are in
`docs/story.md`, Quests.

| Id | Name | Giver | Objectives | Rewards | Milestone |
|----|------|-------|------------|---------|-----------|
| `barrowtakers:q_charter` | The Takers' Charter | Reeve Hasket | talk to Hessel, Tallow, Quennell; return to the Reeve | 20 groats, 50 XP, `charter_tier` 1 | M1 |
| `barrowtakers:q_first_lift` | First Lift | Reeve Hasket | custom: carry 3 relics out of Brinebarrow | 30 groats, 80 XP | M1 |
| `barrowtakers:q_two_ways` | Two Ways to Be Rid | Mother Hessel | custom: sell a relic to Tallow; custom: cleanse a relic | tonic_small x3, 80 XP | M1 |
| `barrowtakers:q_the_claim` | What Comes for the Greedy | Mother Hessel | custom: survive a Claimant (kill it, or let it fade) | grave_salt x2, 120 XP | M2 |
| `barrowtakers:q_salt_names` | Three Names of Salt | Mother Hessel | flag: 3 of Hrothmund's names | salt_knot, 150 XP | M2 |
| `barrowtakers:q_reed_queen` | The Reed Queen's Bower | Reeve Hasket | reach the Reed Bower; custom: carry 3 relics out of Reedbarrow | 60 groats, 200 XP | M2 |
| `barrowtakers:q_downs_remember` | The Downs Remember | Reeve Hasket | flag: name-rank 5; talk to the Reeve | `charter_tier` 2, 100 groats, 250 XP | M2 |
| `barrowtakers:q_hound_lord` | The Hound-Lord's Kennels | Reeve Hasket | kill kennel_guardian; custom: carry 2 relics out of Houndbarrow | 150 groats, 600 XP | M4 |
| `barrowtakers:q_rank_eight` | The Second Rite | Mother Hessel | flag: name-rank 8; talk to Hessel | iron_nail, 400 XP | M4 |
| `barrowtakers:q_ash_and_oath` | Ash and Oath | Mother Hessel | reach `wenna_shrine` in Ashbarrow; talk to Wenna | 500 XP, `met_wenna` | M4 |
| `barrowtakers:q_wennas_comb` | Wenna's Comb | Wenna | collect wenna_comb; talk to Hessel | rowan_tooth, 600 XP | M4 |
| `barrowtakers:q_hasket_ledger` | The Hasket Ledger | Ilberd Quennell | collect hasket_ledger; talk to Quennell | 200 groats, 700 XP, `read_ledger` | M4 |
| `barrowtakers:q_who_whispers` | Who Whispers Through the Curses | Mother Hessel | flag: name-rank 12; talk to Hessel (she names Saelred and sets `heard_saelred`); talk to the Reeve | `charter_tier` 3, 1,000 XP | M4 |
| `barrowtakers:q_twin_kings` | Two Crowns, One Grave | Reeve Hasket | kill twin_guardian; custom: carry 2 relics out of Twinbarrow | 300 groats, 1,500 XP | M5 |
| `barrowtakers:q_long_barrow` | The Long Barrow | Mother Hessel | reach `lid_reached`; talk to Wenna | 1,500 XP | M5 |
| `barrowtakers:q_reeves_secret` | The Reeve's Secret | Ilberd Quennell (needs `read_ledger`) | flag `ending_chosen` (the Reeve's choice: expose or keep silent); talk to Quennell | expose: `ending_exposed`, gravewarden_helm; silent: `ending_silent`, 500 groats; 1,000 XP either way | M5 |
| `barrowtakers:q_names_of_saelred` | Five Names Under the Lid | Wenna | flag: all 5 of Saelred's names; talk to Wenna | wax_plug, 2,000 XP | M5 |
| `barrowtakers:q_the_laying` | The Laying | Wenna | custom `laid_saelred`: be present when Saelred is laid (R46); talk to Wenna | 3,000 XP, `title_layer_of_kings` (title "Layer of Kings") | M5 |
| `barrowtakers:q_crown_whole` | The Crown Made Whole | Ilberd Quennell | custom `cleansed_crown_half_sun` and `cleansed_crown_half_moon` (own rites); bring both clean halves (taken) and talk to Quennell | 1,000 groats, 2,000 XP, `crown_whole` | M5 |
| `barrowtakers:q_tallows_fancy` | Tallow's Fancy | Corvin Tallow | collect sea_glass_eye (cursed) x1, handed over | 60 groats, lead_pin | M2 |
| `barrowtakers:q_gessops_salt` | Salt for Salt | Nan Gessop | collect grave_salt x3, handed over | blind_eye | M3 |
| `barrowtakers:q_amis_rest` | Brother Amis's Rest | Brother Amis | kill brine_wight x12 | tonic_small x5, 200 XP | M2 |
| `barrowtakers:q_pells_last_run` | Pell's Last Run | Old Pell | reach Pell's mark (trigger `pell_mark`, Reedbarrow -1); talk to Pell | 80 groats, 250 XP | M2 |
| `barrowtakers:q_crays_iron` | Teeth for the Forge | Tobin Cray | collect hound_tooth x8 (one a barrow-hound, through `quest_drop`); talk to Cray, who takes them | iron_cap, 400 XP | M4 |
| `barrowtakers:q_catalogue` | Quennell's Catalogue | Ilberd Quennell | custom: sell one clean relic of each of the six families to Quennell | 300 groats, 800 XP, catalogue started | M3 |
| `barrowtakers:q_claimant_bounty` | Claimant Bounty (repeatable, 1 per hour) | Reeve Hasket | custom: help kill another taker's Claimant (R21) | 40 groats, grave_salt, 100 XP x level | M3 |
| `barrowtakers:q_cleansing_contract` | Cleansing Contract (repeatable, 1 per market day) | Mother Hessel | custom: cleanse 2 relics of a commissioned family | 30 groats x tier, 80 XP x tier | M3 |
| `barrowtakers:q_hush_bounty` | Risen and Back (repeatable, 1 per hour) | Reeve Hasket | custom: carry a relic out of a barrow whose Wake reached Risen | 50 groats, 150 XP | M3 |

## Dialogues

| Id | NPC | Purpose | Opens shop / starts quest | Milestone |
|----|-----|---------|---------------------------|-----------|
| `barrowtakers:dlg_reeve` | Reeve Hasket | Calling choice (R1), the charter, act quests, bounties, the confrontation | q_charter, q_first_lift, q_reed_queen, q_downs_remember, q_hound_lord, q_twin_kings, q_claimant_bounty, q_hush_bounty; the confrontation in q_reeves_secret (expose: `ending_exposed`, gravewarden_helm; keep silent: `ending_silent`, 500 groats; either sets `ending_chosen` and is asked once) | M1 (charter, first lift), M2 (callings), later acts as they come |
| `barrowtakers:dlg_hessel` | Mother Hessel | Cleansing (opens the cleansing panel), tonics, lore of curses and names | opens shop_hessel; q_two_ways, q_the_claim, q_salt_names, q_rank_eight, q_ash_and_oath, q_who_whispers, q_long_barrow, q_cleansing_contract | M1 |
| `barrowtakers:dlg_tallow` | Corvin Tallow | The fence: buys cursed goods, gossip | opens shop_tallow; q_tallows_fancy | M1 |
| `barrowtakers:dlg_quennell` | Ilberd Quennell | Buys clean relics, names today's commissions, the catalogue | opens shop_quennell; q_hasket_ledger, q_reeves_secret, q_crown_whole, q_catalogue | M1 |
| `barrowtakers:dlg_gessop` | Nan Gessop | Charms and salt, what each charm wards | opens shop_gessop; q_gessops_salt | M2 |
| `barrowtakers:dlg_cray` | Tobin Cray | Gear | opens shop_cray; q_crays_iron | M2 |
| `barrowtakers:dlg_amis` | Brother Amis | The Lychgate, the dead, a gentle tutorial on dying | q_amis_rest | M2 |
| `barrowtakers:dlg_pell` | Old Pell | New-player pointers by quest state, hawking; his last run | q_pells_last_run | M2 |
| `barrowtakers:dlg_wenna` | Wenna | At the shrine: the barrow-wives' bindings and the comb. At the Lid (condition `at_the_lid`): why Saelred cannot be killed, how to lay him, where his names are, her unfinished knot; these branches open only with q_long_barrow active or done, and to anyone else she says nothing | q_wennas_comb, q_long_barrow (completes), q_names_of_saelred, q_the_laying | M4-M5 |
| `barrowtakers:dlg_lid` | The Lid | Speaking the five names (R46); otherwise only scratches and knocking | none (action `lay_saelred`) | M5 |

## Shops

| Id | Keeper | Stock | Buy-back | Milestone |
|----|--------|-------|----------|-----------|
| `barrowtakers:shop_tallow` | Corvin Tallow | none. Buys: every non-grasping cursed relic by item list; sell rate 0.35 | default (6) | M1 |
| `barrowtakers:shop_quennell` | Ilberd Quennell | none. Buys: tag `clean`; sell rate 1.0; commission bonus paid by the curses module (R26) | default | M1 |
| `barrowtakers:shop_gessop` | Nan Gessop | the six charms at value; grave_salt 40, limited 10, one back every 5 min. Buys nothing | default | M2 |
| `barrowtakers:shop_hessel` | Mother Hessel | tonic_small 12, focus_draught 15; tonic_large 35 (added M4). Buys nothing | default | M1 |
| `barrowtakers:shop_cray` | Tobin Cray | leather_cap, marsh_boots, takers_coat (M2); barrow_mattock, lych_bell, gutstring_sling, coffin_lid_buckler, iron_cap, hobnail_boots (M4); kingsbane_spade, tenor_bell, bone_sling, barrowmail, gravewarden_helm, wightwalker_boots (M5). Buys tags `weapon`, `armour` at 0.5 | default | M2 |

## Other content types

### Map entities and properties

| Thing | What it is | Milestone |
|-------|------------|-----------|
| `grave` entity | A spawn point the barrows module rises wights from (R34). Props: none. Drawn as a grave-slab tile under it. | M1 |
| `barrow` map property | tier; king NPC id; guardian NPC id and spot; throne spot; earthfall tile list; the wight NPC id that rises | M1 |
| `saltwell` tile tag | Chapel floor tiles where Ward regenerates fast (R17) | M1 |
| `saltwell_circle` tile tag | The 4 cleansing circles (R27) | M1 |
| `marsh`, `water`, `ash` tile tags | Move costs 1.5, 2, 1.25 | M2 / M4 |
| Triggers | `pell_mark` (Reedbarrow -1), `wenna_shrine` (Ashbarrow -1), `lid_reached` (Long Barrow -2), `throne_<barrow>` (each throne room, used by quests and the stage system line "You stand before a king.") | M2-M5 |

### Particles (M6, simple bursts in M1)

| Id | Use |
|----|-----|
| `barrowtakers:fx_curse_<family>` (six: leaden grey, brine blue, gnawing red, feeble rust, wightsworn pale green, whispering violet) | A faint aura on carriers, one per family carried; other takers also see the family icon over the name |
| `barrowtakers:fx_grave_rise` | Grave dust when a wight rises |
| `barrowtakers:fx_earthfall` | Dust curtain when earthfall seals and clears |
| `barrowtakers:fx_cleanse` | Salt sparkle on completion of a rite |
| `barrowtakers:fx_claimant` | Smoke trail behind a Claimant |
| `barrowtakers:fx_seal_break` | Stone chips when a seal-stone breaks |
| `barrowtakers:fx_wake_stage` | A short pulse from the throne when a stage rises |
| `barrowtakers:fx_embers` | Embers on a taker who catches Burning (Eadric's ash burst leaves fire as particles only) |
| `barrowtakers:fx_hearth` | Steady sparks over the hearth tiles of the Hearth Throne room |

### Sounds and music

Listed in `docs/art-and-audio.md`, Audio, with their events.

## Scripts the game needs

| Script / module | Trigger | Does | Rule |
|-----------------|---------|------|------|
| `callings` module: `choose_calling` dialogue action, `has_calling` condition | Reeve's dialogue | Stores the calling, gives the starting kit, arms Sling players with range 5, learns level skills, re-applies bonuses on entry | R1, R2, R3 |
| `curses` module: curse evaluation | `itemAdded`, `itemRemoved`, `equipmentChanged`, entering the world, every 10 s | Counts carried cursed relics per family (minus warded), sets status stacks, Leaden walking time, system lines | R5-R10, R13, R14, R42, R44 |
| `curses` module: Wightsworn retargeting | every 500 ms per barrow instance with a Wightsworn carrier | Barrow creatures within 8 tiles with sight switch target | R11 |
| `curses` module: Ward | every second | Drains or restores Ward, Saltwell regen, warning at 30, Claim at 0 | R16-R18 |
| `curses` module: Claimant | Ward 0; `combat:died`; bag changes; logout and entry | Spawn, combat rule (attacks only its carrier), fade, destroy heaviest relic, Ward resets, bounty credit | R19-R22 |
| `claimant_think` | Claimant think | Walks the path to its carrier, attacks in range | R19 |
| `claim_touch` | claimant_touch skill | Holds Ward at 0 | R19 |
| `use_grave_salt` | grave_salt use | Ward +25 unless salted; applies salted | R23 |
| `curses` module: Grasping return | `itemRemoved` with a ground item spawned | Removes the ground item and gives the relic back | R13 |
| `curses` module: cleansing panel and rite | Hessel's `begin_cleansing` action; circle tiles; timers | Eligibility by rank, fee, 60 s to step on, 10 s per weight, cancel and refund, swap to clean twin, name flag, XP | R27-R30 |
| `curses` module: market days and commissions | every server minute; `shops:sold` | Rolls two families per 2-hour day (seeded, stored), announces, pays the bonus | R26 |
| `curses` module: `/hawk` and `/commissions` commands | chat command | Posts the hawk line with rate limit; prints commissions | R43, R26 |
| `barrows` module: Wake | instance open, every second, `pickedUp`, `seal_broken`, Whispering carriers | Wake per instance, cap 100, stages rise only, stage lines and stingers | R31-R33, R12 |
| `barrows` module: rising | every second in Stirring and later | Picks nearest graves, spawns the map's wight, caps, guardian at 75 | R34 |
| `barrows` module: Wrath | Wake 100; king death | Spawns the king, earthfall walls for 90 s via the tile override layer, Wake 60 on king death, no second rising | R35 |
| `hush` | hush skill | Wake -8 (`can_hush` refuses it outside barrows) | R36 |
| `passing_bell` | passing_bell skill | Ward +10 to allies hit (not above max, never while a Claimant lives) | design, Callings |
| `barrows` module: scaling | `npc:spawned` in a barrow | +25% health per extra player | R37 |
| `barrows` module: death drops | `combat:died` of a player in a barrow | Drops all relics on the death tile owned by the party, 10 min | R38 |
| `barrows` module: run summary | a player takes the mouth portal | Collects per-member relics carried out, posts system lines | R39 |
| `barrows` module: charter check | mouth portal use | Refuses below the barrow's tier | R40 |
| `seal_broken` | seal_stone onDeath | Wake +4 | R32 |
| `king_think`, `twins_think`, `saelred_think` | boss think | Skill rotation, summons, Saelred's kneel and rise | R35, R46 |
| `shade_pair` | twin_shade onSpawn | Spawns its pair unless it is itself a pair | content |
| `twin_swap` | twin_swap skill | Swaps the caster with the nearest twin or guardian | content |
| `lay_saelred` | dlg_lid action | Checks the five names and the kneel window, lays Saelred, flags, quest progress, loot | R46 |
| `at_the_lid` | dlg_wenna condition | True in the Long Barrow: Wenna's Lid branches instead of her shrine ones | story |
| `wenna_shrine` | trigger `wenna_shrine` (Ashbarrow -1) | Counts `reach_wenna_shrine`; the first time in an instance, spawns Wenna by her altar with the line "The ash on the altar stirs, and a woman is sitting there who was not there before." | story |
| `quest_drop`, `hasket_seal_broken` | onDeath of barrow hounds, `cist_hearth` and `hasket_seal` | Gives quest items to the party members in the barrow with the quest | story |
| `ward_test` | dlg_hessel action in q_the_claim | Sets Ward to 0 if the player carries a cursed relic, so the Claim comes within a second (at 10 a weight-1 carrier would wait 20 minutes) | story |
| Respawn config | combat | Lychgate, 5 s, full | R4 |
