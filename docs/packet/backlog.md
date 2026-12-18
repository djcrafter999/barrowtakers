# Barrowtakers: backlog

Each entry becomes one GitHub issue, in this order within its milestone.
Rules (R1-R47) are in `docs/design.md`; ids in `docs/content.md`; acts
and quests in `docs/story.md`. "Scenario" means a scenario test in
`tests/` that passes under `npx flagstone test`. The last section maps
every rule to the issue that tests it.

Labels used: `milestone:M<#>`, plus one of `content`, `system`, `map`,
`story`, `art`, `audio`, `ui`, `test`, `balance`, `ops`, `engine-gap`.

## M1: First haul

### Configure the modules and stats for Barrowtakers

- **Labels:** `milestone:M1`, `system`
- **Depends on:** none

Set up the game config as `docs/engine-notes.md` (Modules) says: kit-rpg
with guilds, pvp and building off; stats with might, nerve, wit,
health, focus, ward, attack, defense and max level 15 (R3, without
callings yet); currency groats; equipment slots including `neck`;
inventory decay 10 minutes; parties of 5; instances emptying after 5
minutes, 30 per map; combat respawn at the Lychgate after 5 s, full
restore (R4); npc factions `barrow`, `wild`, `town`, `objects`; add
particles and audio after the kit. Remove the scaffold's rat, elder and
firebolt once replacements exist.

**Done when**
- [ ] `npx flagstone validate` passes.
- [ ] Scenario: a level-1 and a level-5 bot have the health, focus,
  ward, attack and defense R3 gives (no calling bonus).
- [ ] Scenario: a bot killed by an admin command respawns at the
  Lychgate after 5 s with full health and focus and unchanged Ward (R4).

### Build Marrowby's Lychgate, Market Cross, Drowned Lamb, Saltwell and Hall

- **Labels:** `milestone:M1`, `map`
- **Depends on:** Configure the modules and stats for Barrowtakers

Write the map script for the M1 part of `barrowtakers:marrowby`
(content.md, Maps): Lychgate as spawn and respawn, Market Cross, the
Drowned Lamb, the Saltwell chapel with `saltwell` floor tiles and four
`saltwell_circle` tiles, Quennell's shop front, the Reeve's Hall, and
the east gate portal to the Downs. Leave lots for Gessop, Cray and
Amis's yard (M2). No hostile spawners (R41).

**Done when**
- [ ] `npx flagstone map check marrowby` passes.
- [ ] `map render marrowby` attached to the PR.

### Build the Downs road and the Brinebarrow mouth

- **Labels:** `milestone:M1`, `map`
- **Depends on:** Configure the modules and stats for Barrowtakers

Write `barrowtakers:downs` at full size with the chalk road from the
Marrowby gate to the Brinebarrow mouth (a portal to Brinebarrow's
entry) and placeholder grass; the rest is filled in M2.

**Done when**
- [ ] `map check downs` passes; render attached.
- [ ] Scenario: a bot walks from the Lychgate to the Brinebarrow mouth
  by click-to-move.

### Build Brinebarrow

- **Labels:** `milestone:M1`, `map`
- **Depends on:** Build the Downs road and the Brinebarrow mouth

Write `barrowtakers:brinebarrow` (content.md, Maps; design.md, Maps):
mouth portal back to the Downs, entry hall, the earthfall band, 6 rooms
on floor 0 and 5 on -1, stairs, 14 `grave` entities, 9 cist spawners,
3 seal-stones in front of side vaults, the guardian spot and the Salt
Throne. Set `perParty` and the `barrow` map property (tier 1, king
`barrowtakers:hrothmund_risen`, guardian `barrowtakers:salt_guardian`,
rising wight `barrowtakers:brine_wight`, earthfall tiles).

**Done when**
- [ ] `map check brinebarrow` passes on both floors with no unreachable
  area; renders attached.
- [ ] Scenario: two bots in one party arrive in the same instance; a bot
  in another party arrives in a different one (R31).

### Add Brinebarrow's creatures, cists, seal-stones and loot

- **Labels:** `milestone:M1`, `content`
- **Depends on:** Build Brinebarrow

Add `barrowtakers:shore_crab`, `barrowtakers:brine_wight`,
`barrowtakers:salt_guardian`, `barrowtakers:hrothmund_risen`,
`barrowtakers:cist_brine`, `barrowtakers:seal_stone`, the skills
`barrowtakers:wight_grasp` and `barrowtakers:king_salt_spray`, the
status `barrowtakers:chilled`, and the loot tables `loot_critter`,
`loot_dead_t1`, `loot_cist_brine`, `loot_guardian_t1`,
`loot_hrothmund` (content.md). Faction `barrow` hostile to players
(R41). Add `barrowtakers:tonic_small`.

**Done when**
- [ ] `validate` passes.
- [ ] Scenario: a brine-wight aggroes at 5 tiles, casts Grasp, and a
  bot that kills it gets 18 XP (R47, kills part).
- [ ] Scenario: breaking a cist drops one Brinebarrow relic owned by the
  breaker's party.

### Add the Brinebarrow relics and their clean twins

- **Labels:** `milestone:M1`, `content`
- **Depends on:** Configure the modules and stats for Barrowtakers

Add the five Brinebarrow relics, `barrowtakers:hrothmund_helm`, and the
six clean twins, with the tags, weights, values and descriptions of
content.md (R5, R15). Add the five curse statuses for Leaden, Brine,
Gnawing, Feeble and Wightsworn with placeholder icons.

**Done when**
- [ ] `validate` passes.
- [ ] Scenario: each relic has exactly the tags R5 lists; each clean twin
  has `relic`, `clean` and `hrothmund` and no `cursed` (R5, R15).

### Create the curses module with curse evaluation

- **Labels:** `milestone:M1`, `system`
- **Depends on:** Add the Brinebarrow relics and their clean twins

Create the game-local `curses` module (engine-notes.md, Game-local
modules). On every bag or equipment change and on entry, count cursed
relics per family and set each family's status stacks (max 3), refresh
every 10 s, remove at 0 (R6). Implement Leaden walking time (R7) the way
the M1 check in engine-notes.md settles, Brine, Gnawing and Feeble
through the statuses (R8-R10), and Wightsworn's attack bonus and
retargeting (R11).

**Done when**
- [ ] Scenario: pick up a Leaden relic, 1 stack and a 20% longer step;
  a second, 2 stacks; sell one, 1 stack within a tick (R6, R7).
- [ ] Scenario: Brine lowers max health 10% per stack; Gnawing deals 1
  per 4 s per stack and can kill; Feeble lowers attack 15% per stack
  (R8-R10).
- [ ] Scenario: a wight fighting bot A switches to bot B when B picks
  up a Wightsworn relic within 8 tiles in sight; B's attack is 10%
  higher (R11).
- [ ] Scenario: a bot logs out with a relic and back in, and has its
  status again (R6).

### Add Ward drain, regeneration and the warning

- **Labels:** `milestone:M1`, `system`
- **Depends on:** Create the curses module with curse evaluation

In the curses module, drain Ward each second by W/120 while in the
world, regenerate 1 per 6 s with W = 0, 1 per second on `saltwell`
tiles, and send the warning line at 30 and below once per crossing
(R16-R18). Add the Ward bar widget with its pulse.

**Done when**
- [ ] Scenario: weight 6 drains 1 Ward per 20 s; weight 0 regenerates 1
  per 6 s and 1 per s on the Saltwell; no regen while carrying (R16,
  R17).
- [ ] Scenario: Ward does not drain while the bot is logged out (R16).
- [ ] Scenario: the warning line arrives once when Ward crosses 30 and
  again only after rising above 30 and crossing back (R18).

### Create the barrows module with Wake and stages

- **Labels:** `milestone:M1`, `system`
- **Depends on:** Build Brinebarrow

Create the game-local `barrows` module. Keep Wake per instance in its
store from `instances:opened` to `instances:closed` (R31); raise it 1
per 9 s while occupied, 2 per relic ground item first picked up in the
barrow, 4 per `seal_broken` (R32); stages rise only, with a system line
and a stinger event (R33). Add the Wake bar widget with stage names.

**Done when**
- [ ] Scenario: Wake follows each source in R32 and caps at 100.
- [ ] Scenario: a relic dropped and picked up again adds no second +2.
- [ ] Scenario: stages are announced once each in order; lowering Wake
  by admin command does not return to an earlier stage (R33).
- [ ] Scenario: a released instance's Wake is gone; a fresh instance
  starts at 0 (R31).

### Rise the dead from graves and spawn the guardian

- **Labels:** `milestone:M1`, `system`
- **Depends on:** Create the barrows module with Wake and stages

In the barrows module, from Stirring on, rise the map's wight from the
nearest graves at the counts, intervals and caps of R34, with a grave
dust burst, and spawn the guardian once on reaching Risen.

**Done when**
- [ ] Scenario: in Stirring two wights rise every 45 s and stop at 12
  alive; Waking and Risen follow their numbers (R34).
- [ ] Scenario: the Salt Guardian spawns once at 75 and not again after
  it dies (R34).

### Add Wrath: the king rises and earthfall seals the way out

- **Labels:** `milestone:M1`, `system`
- **Depends on:** Rise the dead from graves and spawn the guardian

At Wake 100 spawn the map's king at the throne spot and set the
earthfall tiles to walls with the tile override layer for 90 s, then
clear them. On the king's death set Wake to 60 and never spawn it again
in that instance (R35). Add the `king_think` script for Hrothmund.

**Done when**
- [ ] Scenario: at 100 Hrothmund spawns and the earthfall tiles block a
  path to the mouth for 90 s, then a bot can walk out (R35).
- [ ] Scenario: killing Hrothmund drops the Salt-King's Helm, sets Wake
  60, and Wake reaching 100 again spawns no second king (R35).

### Drop relics on death in a barrow

- **Labels:** `milestone:M1`, `system`
- **Depends on:** Create the barrows module with Wake and stages

On a player's death inside a barrow, move every relic in their bag to
the ground at the death tile, owned by their party, for 10 minutes
(R38). Nothing else drops.

**Done when**
- [ ] Scenario: a bot dies with three relics and a tonic; the relics
  lie on its tile owned by its party, the tonic stays in its bag, and a
  party member can pick them up (R38).

### Post a run summary at the mouth

- **Labels:** `milestone:M1`, `system`
- **Depends on:** Create the barrows module with Wake and stages

When a player takes the mouth portal carrying relics, post R39's
summary to the party members in that instance. Emit a `carried_out`
event (barrow, player, relic count) for quests.

**Done when**
- [ ] Scenario: two party bots leave one after the other; each gets one
  summary listing what each carried out, the highest Wake and the run
  length (R39).

### Add Tallow the fence and Quennell the antiquarian

- **Labels:** `milestone:M1`, `content`
- **Depends on:** Add the Brinebarrow relics and their clean twins

Add `barrowtakers:corvin_tallow`, `barrowtakers:ilberd_quennell`,
`barrowtakers:shop_tallow` (buys non-grasping cursed relics at 0.35),
`barrowtakers:shop_quennell` (buys `clean` at 1.0), and short versions
of `barrowtakers:dlg_tallow` and `barrowtakers:dlg_quennell` that open
the shops.

**Done when**
- [ ] Scenario: Tallow pays 14 for a Gull Brooch and refuses its clean
  twin; Quennell pays 35 for the clean twin and refuses the cursed one
  (R24, R25).

### Add Mother Hessel and the cleansing rite

- **Labels:** `milestone:M1`, `system`
- **Depends on:** Add Ward drain, regeneration and the warning

Add `barrowtakers:mother_hessel`, `barrowtakers:dlg_hessel` (cleansing
branch and tonics), `barrowtakers:shop_hessel`, and in the curses module
the cleansing panel and the rite of R27 (fee, 60 s to reach a circle,
10 s per weight, cancels with refund, swap to the clean twin in the same
slot, one per player and per circle) and its XP (R30). No rank gate yet.

**Done when**
- [ ] Scenario: a bot pays 16 for a Drowned Cup, stands 10 s on a
  circle, and has the clean cup in the same slot and 15 XP more (R27,
  R30).
- [ ] Scenario: stepping off, dying, or giving the relic away mid-rite
  cancels with a full refund; a second bot cannot use an occupied circle
  (R27).

### Add the Reeve and the first three quests

- **Labels:** `milestone:M1`, `story`
- **Depends on:** Add Mother Hessel and the cleansing rite, Post a run summary at the mouth

Add `barrowtakers:reeve_hasket`, a short `barrowtakers:dlg_reeve`, and
the quests `barrowtakers:q_charter`, `barrowtakers:q_first_lift` and
`barrowtakers:q_two_ways` as story.md says, with custom objectives
`carry_out`, `sold_to_fence` and `cleansed` reported by the modules.

**Done when**
- [ ] Scenario: a bot completes all three quests in order and has
  `charter_tier` 1.

### Test the M1 loop end to end

- **Labels:** `milestone:M1`, `test`
- **Depends on:** every M1 issue above

One scenario with two bots in a party: charter, walk to Brinebarrow,
break cists and a seal-stone, fight risen wights, leave at Waking, sell
one relic, cleanse one, sell it clean. A second run waits for Wrath and
is sealed in for 90 s.

**Done when**
- [ ] Both runs pass, and screenshots of the Wake bar at each stage and
  the Ward bar are attached to the PR.

## M2: The Takers' Charter

### Add the callings module and the calling choice

- **Labels:** `milestone:M2`, `system`
- **Depends on:** none

Create the game-local `callings` module: the `choose_calling` dialogue
action and `has_calling` condition, the `calling` flag, starting kits
(calling weapon, waxed jerkin, 20 groats), calling stat bonuses
re-applied on entry, Sling players armed with range 5, skills learned at
levels 1, 3, 6, 10 (R1-R3). Add the calling branch to
`barrowtakers:dlg_reeve`.

**Done when**
- [ ] Scenario: a bot chooses Sling, has the leather sling and range 5
  basic attacks, and is refused a second choice (R1).
- [ ] Scenario: each calling's stats at levels 1 and 10 match R3.

### Add the Spade skills

- **Labels:** `milestone:M2`, `content`
- **Depends on:** Add the callings module and the calling choice

Add `barrowtakers:spadework`, `barrowtakers:shore_up`,
`barrowtakers:bury`, `barrowtakers:earthbreaker` and the statuses
`shored` and `buried` (content.md).

**Done when**
- [ ] Scenario: a Spade bot learns the four skills at 1, 3, 6, 10 and
  never a Bell or Sling skill (R2); Bury stops a wight moving for 2 s.

### Add the Bell skills with Hush and Passing Bell

- **Labels:** `milestone:M2`, `content`
- **Depends on:** Add the callings module and the calling choice

Add `barrowtakers:toll`, `barrowtakers:knell`, `barrowtakers:hush`,
`barrowtakers:passing_bell`, the `knelled` status, and the `hush` and
`passing_bell` scripts (R36; design.md, Callings).

**Done when**
- [ ] Scenario: Hush in a barrow lowers Wake by 8 (not below 0); in town
  it is refused with the R36 line and its cooldown is not spent.
- [ ] Scenario: Passing Bell gives +10 Ward to two allies in radius 3,
  not above maximum, and not to a bot whose Claimant lives.

### Add the Sling skills

- **Labels:** `milestone:M2`, `content`
- **Depends on:** Add the callings module and the calling choice

Add `barrowtakers:sling_stone`, `barrowtakers:pepper_shot`,
`barrowtakers:tripline`, `barrowtakers:volley` and the statuses
`peppered` and `tripped`.

**Done when**
- [ ] Scenario: Sling Stone's projectile hits at 6 tiles; Tripline stops
  all wights in its circle for 3 s; Volley hits a radius-2 circle.

### Add tier 1 gear, Tobin Cray and his smithy

- **Labels:** `milestone:M2`, `content`
- **Depends on:** Add the callings module and the calling choice

Add the tier 1 weapons and armour, `barrowtakers:tobin_cray`,
`barrowtakers:dlg_cray` and `barrowtakers:shop_cray` with its M2 stock.

**Done when**
- [ ] Scenario: a bot buys a Taker's Coat, equips it, and has defense
  +5 and health +30; Cray buys it back at half.

### Add charms, Nan Gessop and grave-salt

- **Labels:** `milestone:M2`, `system`
- **Depends on:** Add the callings module and the calling choice

Add the six charms, `barrowtakers:grave_salt`, `barrowtakers:salted`,
`barrowtakers:nan_gessop`, `barrowtakers:dlg_gessop`,
`barrowtakers:shop_gessop`; teach the curses module to ward the charm's
family (R14) and add `use_grave_salt` (R23).

**Done when**
- [ ] Scenario: with a Lead Pin and two Leaden relics a bot has no
  Leaden status and drains as weight 1 (R14).
- [ ] Scenario: grave-salt gives +25 Ward and Salted; a second use
  within 10 minutes is refused and not consumed (R23).

### Add the Claimant

- **Labels:** `milestone:M2`, `system`
- **Depends on:** Add Ward drain, regeneration and the warning

Add `barrowtakers:claimant`, `barrowtakers:claimant_touch`,
`barrowtakers:loot_claimant`, `claimant_think`, `claim_touch`, and in
the curses module the Claim of R19-R22: spawn at Ward 0 within 4 tiles,
a combat rule that it attacks only its carrier, level and health at
spawn, slower walk, heaviest relic destroyed on a kill with Ward 50,
fade after 3 s with no relic, grave-salt and Ward 40 when killed,
despawn on logout and return 10 s after entry at Ward 0.

**Done when**
- [ ] Scenario: at Ward 0 a Claimant spawns within 4 tiles, hits only
  its carrier, and a bystander can hit it without being hit (R19).
- [ ] Scenario: the Claimant kills its carrier; the heaviest relic is
  gone and Ward is 50 after respawn (R20).
- [ ] Scenario: killing it drops grave-salt and sets Ward 40; selling
  the last relic makes it fade after 3 s with no loot (R21).
- [ ] Scenario: logout despawns it; entry at Ward 0 brings one back
  after 10 s (R22).

### Add the Whispering family and curse system lines

- **Labels:** `milestone:M2`, `system`
- **Depends on:** Create the curses module with curse evaluation

Add `barrowtakers:curse_whispering`; the curses module reports
Whispering carriers in barrows to the barrows module, which adds Wake
per R12. Add the gain and lose lines of R44.

**Done when**
- [ ] Scenario: a bot with two Whispering relics in a barrow adds 2 Wake
  every 15 s beyond the base; in town nothing (R12).
- [ ] Scenario: picking up the first relic of a family shows the R44
  line; losing the last shows "<Family> lifts." (R44).

### Build Reedbarrow

- **Labels:** `milestone:M2`, `map`
- **Depends on:** Build the rest of Marrowby and the Downs

Write `barrowtakers:reedbarrow` (content.md, Maps) with water tiles,
16 graves, 10 cists, 3 seal-stones, the `pell_mark` and
`throne_reedbarrow` triggers, guardian spot and the Reed Bower.

**Done when**
- [ ] `map check reedbarrow` passes; renders of both floors attached.

### Add Reedbarrow's creatures, relics and Aelfrun

- **Labels:** `milestone:M2`, `content`
- **Depends on:** Build Reedbarrow

Add `barrowtakers:mound_rat`, `barrowtakers:reed_drowner`,
`barrowtakers:reed_guardian`, `barrowtakers:aelfrun_risen`,
`barrowtakers:cist_reed`, the skills `drowner_pull` and `reed_drown`,
the `drowned` status, the five Reedbarrow relics, the Drowned Veil and
their clean twins, `loot_cist_reed` and `loot_aelfrun`.

**Done when**
- [ ] `validate` passes.
- [ ] Scenario: Aelfrun rises at Wrath, drowns a radius-2 circle, and
  drops the Drowned Veil (R35).

### Add names and name-rank with the cleansing gate

- **Labels:** `milestone:M2`, `system`
- **Depends on:** Add Mother Hessel and the cleansing rite

On a first cleanse per relic, set `name_<relic>`, keep `name_rank`
equal to the count, and show the whisper line; refuse relics above the
player's rank, greyed in the panel with the rank needed (R28, R29).

**Done when**
- [ ] Scenario: the first Tide-Torc cleanse sets its flag and rank 1;
  the second gives no name (R29).
- [ ] Scenario: a rank-0 bot cannot begin a rank-8 rite and the panel
  shows "Needs 8 names" (R28).

### Build the rest of Marrowby and the Downs

- **Labels:** `milestone:M2`, `map`
- **Depends on:** Build Marrowby's Lychgate, Market Cross, Drowned Lamb, Saltwell and Hall

Finish `barrowtakers:marrowby` (Gessop's stall, Cray's smithy, Amis's
yard, Pell's spot) and `barrowtakers:downs` (marsh tiles, all six barrow
mouths, the Takers' Stone, adder spawners). Mouths of barrows not built
yet lead nowhere and say "This barrow is not open." Add
`barrowtakers:downs_adder` and `barrowtakers:loot_downs`.

**Done when**
- [ ] `map check` passes for both; renders attached.
- [ ] Scenario: an adder on the Downs attacks a bot at 2 tiles; no NPC
  in Marrowby is hostile (R41).

### Check the charter at every barrow mouth

- **Labels:** `milestone:M2`, `system`
- **Depends on:** Build the rest of Marrowby and the Downs

In the barrows module, refuse a mouth portal for a player whose
`charter_tier` is below the barrow's tier, each player checked alone
(R40).

**Done when**
- [ ] Scenario: a tier-1 bot enters Brinebarrow but is refused at the
  Houndbarrow mouth with the R40 line, while its tier-2 party member
  goes through (R40).

### Write Act 1's dialogues

- **Labels:** `milestone:M2`, `story`
- **Depends on:** Add the callings module and the calling choice

Write `dlg_reeve`, `dlg_hessel`, `dlg_tallow`, `dlg_quennell`,
`dlg_gessop`, `dlg_cray`, `barrowtakers:dlg_amis` and
`barrowtakers:dlg_pell` for Act 1 (story.md, Dialogue beats), and add
`barrowtakers:brother_amis` and `barrowtakers:old_pell`.

**Done when**
- [ ] `validate` passes; every dialogue node is reachable (validate's
  dialogue check).

### Add Act 1's main quests

- **Labels:** `milestone:M2`, `story`
- **Depends on:** Write Act 1's dialogues, Add names and name-rank with the cleansing gate

Add `barrowtakers:q_the_claim` (with `ward_test`),
`barrowtakers:q_salt_names`, `barrowtakers:q_reed_queen` and
`barrowtakers:q_downs_remember` as story.md says.

**Done when**
- [ ] Scenario: Act 1 from a fresh bot to `charter_tier` 2, with admin
  shortcuts for fights.

### Add Act 1's side quests

- **Labels:** `milestone:M2`, `story`
- **Depends on:** Add Act 1's main quests

Add `barrowtakers:q_tallows_fancy`, `barrowtakers:q_amis_rest` and
`barrowtakers:q_pells_last_run`.

**Done when**
- [ ] Scenario: each quest completes and gives its rewards.

### Add focus draughts to Hessel's shop

- **Labels:** `milestone:M2`, `content`
- **Depends on:** Add Mother Hessel and the cleansing rite

Add `barrowtakers:focus_draught` and put it in `shop_hessel`.

**Done when**
- [ ] Scenario: a bot buys and drinks one and gains 40 focus.

### Balance Act 1 for two players

- **Labels:** `milestone:M2`, `balance`
- **Depends on:** Add Act 1's side quests

Run two-bot parties of each calling pair through Brinebarrow and
Reedbarrow; tune rising caps and creature numbers so a level 3-5 pair
leaves at Waking alive in most runs.

**Done when**
- [ ] A balance scenario shows at least 7 of 10 runs survive to Waking
  and out, for every calling pair.

## M3: Hot potato

### Make curses follow trades

- **Labels:** `milestone:M3`, `system`
- **Depends on:** none

Turn trade on (it is in the kit) with defaults, and make sure the curses
module re-evaluates both sides on `trade:completed` (R42).

**Done when**
- [ ] Scenario: A trades two Gnawing relics to B; within a tick A has no
  status and no drain, B has 2 stacks and drains at weight 2 (R42).
- [ ] Scenario: a Claimant fades 3 s after its carrier trades away the
  last relic (R21).

### Add Grasping relics

- **Labels:** `milestone:M3`, `system`
- **Depends on:** Make curses follow trades

Tag the regalia with `grasping`, exclude them from Tallow's buy list,
and return a dropped grasping relic to the bag within a tick with the
R13 line (engine-notes.md, Engine gaps, for the method).

**Done when**
- [ ] Scenario: a bot cannot sell the Salt-King's Helm to Tallow, drops
  it and has it back in its bag next tick, then trades it away and
  cleanses another (R13).

### Add market days and commissions

- **Labels:** `milestone:M3`, `system`
- **Depends on:** none

In the curses module, roll two families every 2 hours of server time
with the seeded RNG, store them, announce them, name them in
Quennell's dialogue, add `/commissions`, and pay +50% on a commissioned
clean sale through `shops:sold` (R26).

**Done when**
- [ ] Scenario: two different families are rolled, kept over a restart,
  announced once; selling a commissioned clean relic pays 150%, another
  100% (R26).

### Add the /hawk command

- **Labels:** `milestone:M3`, `system`
- **Depends on:** none

Add `/hawk <slot> <price>` as R43 says, with the place being the map
name or "Market Cross" when standing there.

**Done when**
- [ ] Scenario: the line matches R43; empty slots and non-relics are
  refused; a second hawk within 60 s is refused (R43).

### Add the Claimant bounty

- **Labels:** `milestone:M3`, `story`
- **Depends on:** Add the Claimant

Add `barrowtakers:q_claimant_bounty` and the `claimant_helped` custom
objective from R21.

**Done when**
- [ ] Scenario: a bystander who damaged a Claimant gets progress; its
  carrier does not; the quest repeats after an hour (R21).

### Add cleansing contracts

- **Labels:** `milestone:M3`, `story`
- **Depends on:** Add market days and commissions

Add `barrowtakers:q_cleansing_contract` with the
`cleansed_commissioned` objective.

**Done when**
- [ ] Scenario: two commissioned cleanses complete it; a non-commissioned
  cleanse does not count; it can be taken once per market day.

### Add the Risen and Back bounty

- **Labels:** `milestone:M3`, `story`
- **Depends on:** Post a run summary at the mouth

Add `barrowtakers:q_hush_bounty` and the `carry_out_risen` objective
(the barrows module adds the highest stage to `carried_out`).

**Done when**
- [ ] Scenario: carrying a relic out of a barrow that reached Risen
  completes it; one that reached Waking does not.

### Add Salt for Salt and Quennell's Catalogue

- **Labels:** `milestone:M3`, `story`
- **Depends on:** Add market days and commissions

Add `barrowtakers:q_gessops_salt` and `barrowtakers:q_catalogue` with
`sold_family_clean`, and the `cat_<relic>` flags on clean sales.

**Done when**
- [ ] Scenario: selling one clean relic of each family completes the
  catalogue quest and sets six `cat_` flags.

### Scale barrow creatures by party size

- **Labels:** `milestone:M3`, `system`
- **Depends on:** none

On `npc:spawned` in a barrow, give +25% maximum health per player in the
instance beyond the first (R37).

**Done when**
- [ ] Scenario: a wight rising in a 3-bot instance has 150% health; in a
  1-bot instance 100% (R37).

### Harden logout and rejoin in barrows

- **Labels:** `milestone:M3`, `test`
- **Depends on:** none

Test the engine's rejoin and the game's state around it: Wake kept,
Claimant despawned and restored, rites cancelled, Ward not draining
offline.

**Done when**
- [ ] Scenario: a bot logs out in Brinebarrow and back in within 5
  minutes; same instance, same Wake (R31).
- [ ] Scenario: after 6 minutes it gets a fresh instance at Wake 0.

### Check quests start only from dialogue

- **Labels:** `milestone:M3`, `test`
- **Depends on:** none

Add a test that walks every quest in content.md and checks each is
started only by a dialogue action (R45).

**Done when**
- [ ] Scenario: every quest has exactly one starting dialogue, and its
  prerequisites match story.md (R45).

### Run a ten-bot market scenario

- **Labels:** `milestone:M3`, `test`
- **Depends on:** every M3 issue above

Ten bots in three parties run Brinebarrow and Reedbarrow, trade relics
in Market Cross, hawk, cleanse and kill a Claimant together for 30
simulated minutes.

**Done when**
- [ ] No errors; tick p99 under 50 ms; at least 10 trades and 5 rites
  recorded.

## M4: Names in the Dark

### Build Houndbarrow

- **Labels:** `milestone:M4`, `map`
- **Depends on:** none

Write `barrowtakers:houndbarrow` (content.md, Maps) with kennels, 18
graves, 11 cists, 4 seal-stones, the guardian spot and the Kennel
Throne.

**Done when**
- [ ] `map check houndbarrow` passes; renders attached.

### Add Houndbarrow's creatures, relics and Cyneward

- **Labels:** `milestone:M4`, `content`
- **Depends on:** Build Houndbarrow

Add `barrowtakers:barrow_hound`, `barrowtakers:hound_wight`,
`barrowtakers:kennel_guardian`, `barrowtakers:cyneward_risen`,
`barrowtakers:cist_hound`, the skills `hound_bite` and `hound_howl`, the
`bleeding` status, the five Houndbarrow relics, the Hound-Lord's Spear,
their clean twins, and their loot tables.

**Done when**
- [ ] Scenario: Cyneward's howl summons two hounds; he drops his spear
  at death (R35).

### Build Ashbarrow with Wenna's shrine and the sealed vault

- **Labels:** `milestone:M4`, `map`
- **Depends on:** none

Write `barrowtakers:ashbarrow` with ash tiles, the `wenna_shrine`
trigger, the sealed vault behind a seal-stone, and the Hearth Throne.

**Done when**
- [ ] `map check ashbarrow` passes; renders attached.

### Add Ashbarrow's creatures, relics and Eadric

- **Labels:** `milestone:M4`, `content`
- **Depends on:** Build Ashbarrow with Wenna's shrine and the sealed vault

Add `barrowtakers:ash_moth`, `barrowtakers:ash_husk`,
`barrowtakers:hearth_guardian`, `barrowtakers:eadric_risen`,
`barrowtakers:cist_ash`, the skills `husk_flare` and `ash_burst`, the
`burning` status, the five Ashbarrow relics, the Ashhand Gauntlet, their
clean twins and loot tables.

**Done when**
- [ ] Scenario: an ash burst burns three bots in its circle; Eadric
  drops the gauntlet at death.

### Add marsh-hounds to the Downs

- **Labels:** `milestone:M4`, `content`
- **Depends on:** none

Add `barrowtakers:marsh_hound` spawners in the south marsh.

**Done when**
- [ ] Scenario: a marsh-hound aggroes at 5 tiles and leashes at 12.

### Add tier 2 gear and strong tonics

- **Labels:** `milestone:M4`, `content`
- **Depends on:** none

Add the tier 2 weapons, buckler, iron cap and hobnail boots to Cray's
stock and to guardian loot, and `barrowtakers:tonic_large` to Hessel's
shop.

**Done when**
- [ ] `validate` passes; a scenario buys and equips each tier 2 piece.

### Add Wenna

- **Labels:** `milestone:M4`, `story`
- **Depends on:** Build Ashbarrow with Wenna's shrine and the sealed vault

Add `barrowtakers:wenna` at the shrine and `barrowtakers:dlg_wenna`
(Act 2 branches).

**Done when**
- [ ] Wenna's dialogue validates and appears only after reaching the
  shrine.

### Add the quest_drop script

- **Labels:** `milestone:M4`, `system`
- **Depends on:** Add Ashbarrow's creatures, relics and Eadric

Give hound teeth, Wenna's comb and the Hasket ledger to each party
member who has the quest, as content.md says.

**Done when**
- [ ] Scenario: of two party bots, only the one with
  `q_hasket_ledger` gets the ledger from the vault.

### Add Act 2's quests

- **Labels:** `milestone:M4`, `story`
- **Depends on:** Add Wenna, Add the quest_drop script

Add `barrowtakers:q_hound_lord`, `barrowtakers:q_rank_eight`,
`barrowtakers:q_ash_and_oath`, `barrowtakers:q_wennas_comb`,
`barrowtakers:q_hasket_ledger` and `barrowtakers:q_who_whispers`, and
the Act 2 branches of the town dialogues.

**Done when**
- [ ] Scenario: Act 2 from `charter_tier` 2 to 3 with admin shortcuts.

### Add Teeth for the Forge

- **Labels:** `milestone:M4`, `story`
- **Depends on:** Add the quest_drop script

Add `barrowtakers:q_crays_iron`.

**Done when**
- [ ] Scenario: eight teeth complete it and give the iron cap.

### Balance tier 2 barrows

- **Labels:** `milestone:M4`, `balance`
- **Depends on:** Add Act 2's quests

Tune hound speed, rising caps and king health for three level-8 bots.

**Done when**
- [ ] At least 7 of 10 simulated three-bot runs reach Risen and get out
  in both barrows.

### Check the tier 2 market spread

- **Labels:** `milestone:M4`, `balance`
- **Depends on:** Balance tier 2 barrows

Rerun the market scenario with tier 2 relics and bots below and above
rank 8; record trade prices.

**Done when**
- [ ] A report in the PR gives the average trade price as a share of
  value, and the M7 balance issue links it.

## M5: The Unburied King

### Build Twinbarrow

- **Labels:** `milestone:M5`, `map`
- **Depends on:** none

Write `barrowtakers:twinbarrow` with two mirrored wings, 20 graves, 12
cists, 4 seal-stones and the Twin Thrones.

**Done when**
- [ ] `map check twinbarrow` passes; renders attached.

### Add Twinbarrow's creatures, relics and the Twin Kings

- **Labels:** `milestone:M5`, `content`
- **Depends on:** Build Twinbarrow

Add `barrowtakers:twin_shade` (`shade_pair`), `barrowtakers:mirror_wight`,
`barrowtakers:twin_guardian` (`twin_swap`), `barrowtakers:osred_risen`,
`barrowtakers:oswy_risen` (`twins_think`), `barrowtakers:cist_twin`, the
five Twinbarrow relics, the Twin Circlets, clean twins and loot. The
barrows module treats both twins as the king (R35 on the second death).

**Done when**
- [ ] Scenario: twin shades spawn in pairs; the twins swap and level
  health; the circlets drop only on the second death; Wake goes to 60
  then.

### Build the Long Barrow

- **Labels:** `milestone:M5`, `map`
- **Depends on:** none

Write `barrowtakers:long_barrow` with three floors, the processional
way, the court, the Lid chamber, the `lid_reached` trigger, 24 graves,
12 cists and 4 seal-stones.

**Done when**
- [ ] `map check long_barrow` passes on all three floors; renders
  attached.

### Add the Long Barrow's creatures and relics

- **Labels:** `milestone:M5`, `content`
- **Depends on:** Build the Long Barrow

Add `barrowtakers:lid_crawler`, `barrowtakers:unburied_courtier`,
`barrowtakers:steward_shade`, `barrowtakers:cist_long`, the skill
`saelred_knock` and the `deafened` status, the five Long Barrow relics
and their clean twins, and loot tables.

**Done when**
- [ ] `validate` passes; the Steward's Shade spawns at Risen and drops
  the Burial Chain.

### Add Saelred, the Lid and the Laying

- **Labels:** `milestone:M5`, `system`
- **Depends on:** Add the Long Barrow's creatures and relics

Add `barrowtakers:saelred_unburied` with `saelred_think`,
`barrowtakers:the_lid`, `barrowtakers:dlg_lid`, the `lay_saelred`
action and `barrowtakers:loot_saelred` with the crown halves, as R46
says.

**Done when**
- [ ] Scenario: Saelred kneels at 25% and cannot be hit; a bot with the
  five names lays him at the Lid; all bots in the instance get
  `laid_saelred`; a crown half drops (R46).
- [ ] Scenario: with no named bot, he rises at 50% after 30 s and
  cannot die (R46).

### Add the crown halves

- **Labels:** `milestone:M5`, `content`
- **Depends on:** Add Saelred, the Lid and the Laying

Add `barrowtakers:crown_half_sun`, `barrowtakers:crown_half_moon` and
their clean twins (rank 28, grasping).

**Done when**
- [ ] Scenario: a rank-27 bot cannot cleanse a half; a rank-28 bot can
  (R28).

### Add tier 3 gear

- **Labels:** `milestone:M5`, `content`
- **Depends on:** none

Add the tier 3 weapons and armour to Cray's stock and king loot.

**Done when**
- [ ] `validate` passes; a scenario equips each piece.

### Add Wenna at the Lid

- **Labels:** `milestone:M5`, `story`
- **Depends on:** Build the Long Barrow

Place Wenna in the Lid chamber and add her Act 3 branches.

**Done when**
- [ ] Her Lid branches validate and show only with
  `barrowtakers:q_long_barrow` active or done.

### Add Act 3's quests

- **Labels:** `milestone:M5`, `story`
- **Depends on:** Add Wenna at the Lid, Add the crown halves

Add `barrowtakers:q_twin_kings`, `barrowtakers:q_long_barrow`,
`barrowtakers:q_reeves_secret`, `barrowtakers:q_names_of_saelred`,
`barrowtakers:q_the_laying` and `barrowtakers:q_crown_whole`, and the
Act 3 town dialogue.

**Done when**
- [ ] Scenario: Act 3 to the end of q_crown_whole with admin shortcuts.
- [ ] Scenario: q_reeves_secret sets exactly one of `ending_exposed` and
  `ending_silent`.

### Add the endings to town dialogue

- **Labels:** `milestone:M5`, `story`
- **Depends on:** Add Act 3's quests

Change the Reeve's, Tallow's and Hessel's lines by ending flag, and add
the titles "Layer of Kings" and "Keeper of the Catalogue" to name tags.

**Done when**
- [ ] Scenario: a bot with each ending flag sees the matching lines.
- [ ] Scenario: 37 `cat_` flags give the catalogue title.

### Check XP sources

- **Labels:** `milestone:M5`, `test`
- **Depends on:** Add Act 3's quests

Add a test that XP changes only from kills, cleansing and quests (R47).

**Done when**
- [ ] Scenario: picking up, selling, trading and hawking give 0 XP;
  cleansing a weight-3 relic gives 45 (R30, R47).

### Balance tier 3 and the Laying

- **Labels:** `milestone:M5`, `balance`
- **Depends on:** Add Saelred, the Lid and the Laying

Tune tier 3 creatures, the twins and Saelred for five level-14 bots.

**Done when**
- [ ] At least 6 of 10 simulated five-bot Long Barrow runs end in a
  laying.

### Check Wrath runs as endgame

- **Labels:** `milestone:M5`, `balance`
- **Depends on:** Balance tier 3 and the Laying

Measure regalia and crown half income from Wrath runs against the
income targets in design.md.

**Done when**
- [ ] A report in the PR shows groats per hour for Wrath runs within
  20% of a tier 3 Risen run, so both stay worth doing.

### Add the second Long Barrow quest checks

- **Labels:** `milestone:M5`, `test`
- **Depends on:** Add Act 3's quests

Test that a player without the names can still complete
`barrowtakers:q_the_laying` in a party with a named player.

**Done when**
- [ ] Scenario: two bots, one named, lay Saelred; both complete the
  quest.

### Write the in-game help for the endgame

- **Labels:** `milestone:M5`, `story`
- **Depends on:** Add the endings to town dialogue

Give Pell and Quennell lines that point finished players at Wrath runs,
the catalogue and carrying newer takers.

**Done when**
- [ ] Dialogue validates; lines show only with `laid_saelred`.

## M6: Salt, bells and dust

### Choose and import the tilesets

- **Labels:** `milestone:M6`, `art`
- **Depends on:** none

Follow `docs/art-and-audio.md`: pick town, downs and barrow tilesets,
import with `npx flagstone art tileset`, list them in `CREDITS.md`.

**Done when**
- [ ] Every map renders with real tiles; screenshots attached.

### Import character and creature sprites

- **Labels:** `milestone:M6`, `art`
- **Depends on:** Choose and import the tilesets

Import sprites for the three callings, town NPCs, every creature and
object in the asset list.

**Done when**
- [ ] No placeholder sprite remains; `art inspect` clean.

### Draw curse family icons and item icons

- **Labels:** `milestone:M6`, `art`
- **Depends on:** none

Six curse icons that differ by shape (anvil, drop, teeth, cracked blade,
eye, mouth) plus the grasping hand overlay; icons for every relic,
charm, gear and consumable.

**Done when**
- [ ] A greyscale screenshot of the six status icons shows six distinct
  shapes.

### Add the curse auras and barrow particles

- **Labels:** `milestone:M6`, `art`
- **Depends on:** none

Add every particle in content.md, Other content types, replacing the M1
bursts.

**Done when**
- [ ] Particle count stays under 2,000 in a five-bot Wrath fight
  (headless count).

### Add sound effects

- **Labels:** `milestone:M6`, `audio`
- **Depends on:** none

Add every sound in art-and-audio.md, Audio, on its events.

**Done when**
- [ ] Each listed event plays its sound in a headless audio log.

### Add music and stage ambience

- **Labels:** `milestone:M6`, `audio`
- **Depends on:** Add sound effects

Add town, Downs and barrow music, and a barrow ambience layer per Wake
stage with cross-fade.

**Done when**
- [ ] Barrow ambience changes at each stage; each stinger plays once
  (R33).

### Theme the UI and relic tooltips

- **Labels:** `milestone:M6`, `ui`
- **Depends on:** Draw curse family icons and item icons

Theme panels (parchment, salt-white, iron), and make relic tooltips show
family icon, effect line, weight, king, rank and value.

**Done when**
- [ ] Screenshots of the bag with relic tooltips and the cleansing panel
  attached.

### Decide on lighting

- **Labels:** `milestone:M6`, `system`
- **Depends on:** Choose and import the tilesets

Try the lighting module with barrows at a fixed dark ambient and a
carried light per player; keep it only if it does not hide curse auras
(design.md, Open questions). Update design.md either way.

**Done when**
- [ ] design.md says whether lighting is on, and why.

### Polish the Claimant chase

- **Labels:** `milestone:M6`, `art`
- **Depends on:** Add the curse auras and barrow particles

Smoke trail, stinger, screen-edge pulse while a Claimant lives.

**Done when**
- [ ] Screenshot of a chase in Market Cross attached.

### Replace placeholder credits

- **Labels:** `milestone:M6`, `ops`
- **Depends on:** every M6 issue above

Check `CREDITS.md` lists every asset with its source and license.

**Done when**
- [ ] Every file under `content/` with art or sound is in `CREDITS.md`.

## M7: Launch

### Balance XP and pacing

- **Labels:** `milestone:M7`, `balance`
- **Depends on:** none

Tune the XP curve or quest XP so pacing meets design.md.

**Done when**
- [ ] A solo bot reaches level 5 in 80-110 simulated minutes and level 10
  in 4-6 hours.

### Balance the economy

- **Labels:** `milestone:M7`, `balance`
- **Depends on:** Balance XP and pacing

Rerun the market scenario with 20 bots; adjust the fence rate or the
cleansing fee if tier 2 trades sit outside 40-60% of value. Update
design.md.

**Done when**
- [ ] Report in the PR; design.md numbers match the config.

### Balance Ward and Wake

- **Labels:** `milestone:M7`, `balance`
- **Depends on:** Balance the economy

Check Ward pacing (design.md) and typical run lengths (10-15 minutes)
against playtests; tune.

**Done when**
- [ ] Median simulated run length 10-15 minutes; median Claims per hour
  per player under 1.

### Load test at 60 players

- **Labels:** `milestone:M7`, `test`
- **Depends on:** none

60 bots, 15 parties, all barrows, 30 simulated minutes.

**Done when**
- [ ] Tick p99 under 50 ms; under 1,000 NPCs alive; no errors.

### Deploy the server

- **Labels:** `milestone:M7`, `ops`
- **Depends on:** Load test at 60 players

Deploy from `deploy/` as the engine's deployment doc says; back up the
database nightly.

**Done when**
- [ ] The server runs, survives a restart with commissions, Ward and
  flags intact, and a backup restores.

### Polish onboarding

- **Labels:** `milestone:M7`, `ui`
- **Depends on:** none

First-run tips (Wake bar, Ward bar, curse icons), Pell's pointers, and a
`/help` page for `/hawk` and `/commissions`.

**Done when**
- [ ] A timed playtest: a new player reaches Brinebarrow within 10
  minutes.

### Write release notes and the player guide

- **Labels:** `milestone:M7`, `ops`
- **Depends on:** none

A short player guide in the README (curses, Ward, Wake, cleansing,
trading) and release notes.

**Done when**
- [ ] README and release notes merged.

### Run an open playtest evening

- **Labels:** `milestone:M7`, `test`
- **Depends on:** Deploy the server

15-20 players for two hours; collect bugs as issues.

**Done when**
- [ ] Every bug found has an issue; launch blockers fixed.

### Tag the launch release

- **Labels:** `milestone:M7`, `ops`
- **Depends on:** Run an open playtest evening

Tag v1.0.0 and update design.md's Open questions.

**Done when**
- [ ] Tag pushed; design.md current.

## Rule coverage

| Rule | Tested in |
|------|-----------|
| R1 | Add the callings module and the calling choice |
| R2 | Add the Spade skills |
| R3 | Configure the modules and stats; Add the callings module |
| R4 | Configure the modules and stats |
| R5 | Add the Brinebarrow relics and their clean twins |
| R6-R11 | Create the curses module with curse evaluation |
| R12 | Add the Whispering family and curse system lines |
| R13 | Add Grasping relics |
| R14 | Add charms, Nan Gessop and grave-salt |
| R15 | Add the Brinebarrow relics and their clean twins |
| R16-R18 | Add Ward drain, regeneration and the warning |
| R19-R22 | Add the Claimant (R21 also: Make curses follow trades, Add the Claimant bounty) |
| R23 | Add charms, Nan Gessop and grave-salt |
| R24, R25 | Add Tallow the fence and Quennell the antiquarian |
| R26 | Add market days and commissions |
| R27 | Add Mother Hessel and the cleansing rite |
| R28 | Add names and name-rank with the cleansing gate; Add the crown halves |
| R29 | Add names and name-rank with the cleansing gate |
| R30 | Add Mother Hessel and the cleansing rite; Check XP sources |
| R31 | Create the barrows module with Wake and stages; Build Brinebarrow; Harden logout and rejoin |
| R32, R33 | Create the barrows module with Wake and stages |
| R34 | Rise the dead from graves and spawn the guardian |
| R35 | Add Wrath: the king rises and earthfall seals the way out |
| R36 | Add the Bell skills with Hush and Passing Bell |
| R37 | Scale barrow creatures by party size |
| R38 | Drop relics on death in a barrow |
| R39 | Post a run summary at the mouth |
| R40 | Check the charter at every barrow mouth |
| R41 | Build the rest of Marrowby and the Downs; Add Brinebarrow's creatures |
| R42 | Make curses follow trades |
| R43 | Add the /hawk command |
| R44 | Add the Whispering family and curse system lines |
| R45 | Check quests start only from dialogue |
| R46 | Add Saelred, the Lid and the Laying |
| R47 | Check XP sources |
