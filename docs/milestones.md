# Barrowtakers: milestones

From the scaffolded starter game to launch. Each milestone ends with
something playable and testable. Rules (R1-R47) are in `docs/design.md`;
ids in `docs/content.md`; acts and quests in `docs/story.md`.

| # | Name | Goal | Size |
|---|------|------|------|
| M1 | First haul | One barrow that wakes, five cursed relics, Ward, the fence and the cleanser, on placeholder art | M |
| M2 | The Takers' Charter | Callings and skills, all six curse families, charms, salt and the Claim, names, Reedbarrow, the whole town, Act 1 | L |
| M3 | Hot potato | Trading curses, Grasping, commissions, `/hawk`, bounties and contracts, party play hardened | M |
| M4 | Names in the Dark | Houndbarrow and Ashbarrow, tier 2 relics and gear, Wenna and the ledger, Act 2 | L |
| M5 | The Unburied King | Twinbarrow and the Long Barrow, tier 3, regalia and crown, the Laying, Act 3 and the endgame | L |
| M6 | Salt, bells and dust | Real art, curse auras and particles, sound and music, UI polish | M |
| M7 | Launch | Balance pass, economy check, load test, deploy, onboarding, release | M |

## M1: First haul

**Goal.** Two friends can walk from Marrowby to Brinebarrow, break cists
for cursed relics while the barrow wakes stage by stage, feel each curse
as they pick it up, watch their Ward drain, get out (or wake the
Salt-King and get sealed in), then sell to the fence or cleanse at the
Saltwell and sell clean to the antiquarian.

**Includes.** Module config (`docs/engine-notes.md`); stats (R3 without
callings; everyone gets a placeholder kit); respawn (R4); Marrowby M1
part and the Downs road with the Brinebarrow mouth (design.md, Maps);
`barrowtakers:brinebarrow` with graves, cists, seal-stones and earthfall;
Brinebarrow creatures, Hrothmund and their loot; the five Brinebarrow
relics, their clean twins and `barrowtakers:hrothmund_helm`; the curses
module's evaluation, five curse statuses (R5-R11, R15), Ward drain and
regen and the warning (R16-R18); the barrows module's Wake, stages,
rising, guardian, Wrath, death drops, run summary (R31-R35, R38, R39,
R41); fence and antiquarian (R24, R25); the cleansing rite with no rank
gate yet (R27, R30); Ward and Wake HUD widgets; quests
`barrowtakers:q_charter`, `barrowtakers:q_first_lift`,
`barrowtakers:q_two_ways` with simple dialogues. Particles only as
simple coloured bursts. All art is the scaffold's placeholders.

**Done when.**

- [ ] `npx flagstone validate` passes with every M1 id from
  `docs/content.md`.
- [ ] Scenario: a bot picks up a Gull Brooch and has Leaden with 1
  stack and a 20% longer step; picks up a second Leaden relic and has 2
  stacks; sells one and drops to 1 stack within a tick (R6, R7).
- [ ] Scenarios for Brine, Gnawing, Feeble and Wightsworn as R8-R11
  state.
- [ ] Scenario: a bot carrying weight 6 loses 1 Ward per 20 s; with
  nothing cursed it regains 1 per 6 s, and 1 per s on Saltwell tiles
  (R16, R17); the warning fires once at 30 (R18).
- [ ] Scenario: Wake rises 1 per 9 s with a bot inside, +2 per relic
  picked up, +4 per seal-stone; stages rise and never fall; rising
  wights respect the caps; the Salt Guardian appears once at 75
  (R31-R34).
- [ ] Scenario: at Wake 100 Hrothmund spawns, the earthfall tiles block
  the way out for 90 s and then clear; killing him sets Wake 60 and
  drops the helm (R35).
- [ ] Scenario: a bot dies in Brinebarrow with three relics; they lie on
  its death tile for 10 minutes, owned by its party; it wakes at the
  Lychgate after 5 s with full health and the same Ward (R4, R38).
- [ ] Scenario: fence pays 35% for a cursed relic and refuses a clean
  one; Quennell pays 100% for a clean one and refuses a cursed one (R24,
  R25).
- [ ] Scenario: a cleansing rite completes, cancels on stepping off with
  a full refund, and gives 15 XP per weight (R27, R30).
- [ ] Scenario: two bots in a party leave by the mouth and both get the
  run summary (R39).
- [ ] `map check` passes for marrowby, downs and brinebarrow; renders
  attached to their PRs.

**Playtest.** Two browser tabs, one party. Run Brinebarrow twice: once
leaving at Stirring, once staying until Wrath. Was leaving early a real
decision? Could you read the Wake bar and the curse icons at a glance?
Did the fence-or-cleanse choice feel different for different relics?

**Risks.** Changing walking time for Leaden may not be open to a
game-local module (engine-notes.md, Engine gaps); fallback: Leaden
applies a short `prevents move` pulse (0.2 s every 1 s per stack) that
gives the same feel. Rising waves may overwhelm two players at level 1;
tune caps before adding content.

## M2: The Takers' Charter

**Goal.** A new player can play Act 1 start to finish: choose a calling,
learn the trade, meet every town NPC, run Brinebarrow and Reedbarrow,
wear a charm, survive a Claim, learn five names and earn the tier 2
charter.

**Includes.** The `callings` module and all 12 calling skills (R1-R3,
R36); starting kits and tier 1 gear; charms (R14) and Gessop's shop;
grave-salt (R23); the Claimant (R19-R22); the Whispering family (R12);
names and name-rank (R28, R29) with the rank gate shown in the panel;
`barrowtakers:reedbarrow` and its creatures, Aelfrun and loot; the whole
of Marrowby and the Downs with all six mouths and the charter check
(R40), adders on the Downs; curse system lines (R44); Act 1 dialogues
and quests (story.md, Act 1, and side quests marked M2); Hessel's and
Cray's shops.

**Done when.**

- [ ] Scenario: a bot chooses Bell, has the handbell, Toll at level 1,
  Knell at 3, Hush at 6, Passing Bell at 10, never a Spade skill, and
  cannot choose again (R1, R2).
- [ ] Scenario: stats for each calling at levels 1 and 10 match R3.
- [ ] Scenario: a bot wearing a Lead Pin and carrying two Leaden relics
  has no Leaden status and drains Ward as weight 1 (R14, R16).
- [ ] Scenario: at Ward 0 a Claimant spawns within 4 tiles, attacks only
  its carrier, ignores a bystander who hits it; killing it drops grave
  salt and sets Ward 40; letting it kill the carrier destroys the
  heaviest relic and sets Ward 50 (R19-R21).
- [ ] Scenario: a carrier who sells their last relic sees the Claimant
  fade after 3 s; logging out and back in at Ward 0 brings a new one
  after 10 s (R21, R22).
- [ ] Scenario: Hush lowers Wake by 8 in a barrow and fails in town
  without spending its cooldown (R36); Whispering raises Wake as R12.
- [ ] Scenario: a bot at name-rank 0 cannot cleanse a rank-8 relic; the
  first cleanse of a relic sets its name flag and the rank; a second
  gives none (R28, R29).
- [ ] Scenario: a tier-1 bot is refused at the Houndbarrow mouth (R40).
- [ ] Scenario test walks Act 1's quest chain with admin shortcuts for
  combat, ending with `charter_tier` 2.
- [ ] `map check` passes for reedbarrow and the full marrowby and downs.

**Playtest.** Three tabs, one of each calling. Play Act 1 from a fresh
character. Does every calling feel useful in a barrow? Does Hush matter?
Get one player Claimed in Market Cross and have the other two kill it.

**Risks.** The Claimant's chase may feel unfair if a Leaden carrier
cannot escape; fallback: the Claimant pauses 3 s after each hit it lands.
Act 1 may be too short to reach rank 5; fallback: Hessel gives one name
in dialogue at the end of q_salt_names.

## M3: Hot potato

**Goal.** With 4-6 players online the market works: relics change hands
through trade with their curses, commissions shift prices every market
day, `/hawk` fills global chat with offers, and helping strangers with
their Claimants pays.

**Includes.** Trade config and the curse-follows-trade checks (R42);
Grasping (R13); market days and commissions (R26) with `/commissions`;
`/hawk` (R43); the three repeatable contracts and their custom
objectives; q_gessops_salt and q_catalogue; party scaling (R37);
logout and rejoin in barrows; quest rules (R45); a multi-bot market
scenario.

**Done when.**

- [ ] Scenario: bot A trades two Gnawing relics to bot B; within a tick
  A has no Gnawing status and no Ward drain, B has 2 stacks and drains
  at weight 2 (R42).
- [ ] Scenario: a grasping relic cannot be sold to Tallow, returns to
  the bag when dropped, but leaves by trade and cleansing (R13).
- [ ] Scenario: a market day rolls two different families, survives a
  restart, announces itself, and the bonus is paid on a commissioned
  clean sale only (R26).
- [ ] Scenario: `/hawk` posts the R43 line, refuses an empty slot and a
  tonic, and refuses a second post within 60 s.
- [ ] Scenario: a bystander who damages another bot's Claimant gets
  bounty progress; the carrier does not (R21).
- [ ] Scenario: creatures in a 3-bot instance spawn with +50% health
  (R37).
- [ ] Scenario: a bot logs out in a barrow and back in within 5 minutes,
  returning to the same instance with Wake unchanged (R31).
- [ ] Scenario: no quest can start except from dialogue (R45).
- [ ] Scenario: 10 bots in 3 parties run Brinebarrow and Reedbarrow,
  trade relics in Market Cross and cleanse, for 30 simulated minutes,
  with no errors and tick p99 under 50 ms.

**Playtest.** Five or six people for an hour, with a rule that nobody
may fence. Do trades happen? At what share of value? Does anyone use
`/hawk`? Write the prices seen into the M7 balance issue.

**Risks.** Too few players at launch for a market; fallback: Tallow's
35% keeps solo play viable, and commissions give clean sales a reason
without trade. Spam from `/hawk`; fallback: raise the limit to 120 s.

## M4: Names in the Dark

**Goal.** Act 2 is playable: tier 2 barrows, the second rite, Wenna,
the ledger, and the revelation of Saelred, ending with the tier 3
charter.

**Includes.** `barrowtakers:houndbarrow` and `barrowtakers:ashbarrow`,
their creatures, guardians, kings (Cyneward, Eadric) and loot; marsh
hounds; tier 2 relics and their regalia; tier 2 gear and the buckler;
strong tonics; Wenna and her dialogue; quest items via `quest_drop`;
Act 2 quests and q_crays_iron; monster skills for hounds and husks.

**Done when.**

- [ ] `validate` passes with every M4 id.
- [ ] Scenario: Cyneward's howl summons two hounds; Eadric's ash burst
  burns; both drop their regalia when killed at Wrath (R35).
- [ ] Scenario: a bot with `q_hasket_ledger` breaks Ashbarrow's sealed
  vault and gets the ledger; a party member without the quest does not.
- [ ] Scenario test walks Act 2's chain with admin shortcuts, ending
  with `charter_tier` 3.
- [ ] Balance check: a party of three level-8 bots clears Houndbarrow to
  Risen and gets out alive in at least 7 of 10 simulated runs.
- [ ] `map check` passes for both maps; renders attached.

**Playtest.** Three players at level 8 run both barrows. Do tier 2
relics feel heavy enough that the rank-8 gate creates trades?

**Risks.** Hound speed may outrun players too often; fallback: hound
leash 10 and speed 350 ms.

## M5: The Unburied King

**Goal.** Act 3 and the endgame: Twinbarrow, the Long Barrow, the
Reeve's choice, the Laying, the crown, and Wrath runs worth repeating.

**Includes.** `barrowtakers:twinbarrow` and `barrowtakers:long_barrow`
(three floors), their creatures, guardians and kings, Saelred and the
Lid (R46); tier 3 relics, regalia, crown halves; tier 3 gear; Act 3
quests; the endings; the catalogue's 37-relic title; XP sources checked
(R47).

**Done when.**

- [ ] Scenario: Osred and Oswy swap places and level their health; the
  twin circlets drop only when the second twin dies.
- [ ] Scenario (R46): Saelred kneels at 25%; a bot with all five names
  talks to the Lid within 30 s and lays him; every bot in the instance
  gets `laid_saelred`; a crown half drops. Without the names he rises
  at 50% after 30 s.
- [ ] Scenario: q_reeves_secret sets exactly one ending flag and the
  matching reward.
- [ ] Scenario: XP comes from kills, cleansing and quests only; picking
  up, selling and trading give none (R47).
- [ ] Scenario test walks Act 3's chain with admin shortcuts to the end
  of q_crown_whole.
- [ ] `map check` passes for both maps; the Long Barrow renders all
  three floors.

**Playtest.** A party of five at level 14-15, one with all five names,
two without, through the Long Barrow to the Laying. Is the kneel window
readable? Then a second run with the named player absent.

**Risks.** The Laying depends on one player; fallback: Wenna says the
names for a party with three or more members holding four of five each
(only if playtests show parties stall).

## M6: Salt, bells and dust

**Goal.** The game looks and sounds like itself: real tiles and
sprites, readable curse auras and icons, barrow sound that rises with
Wake, and music for town, Downs and barrows.

**Includes.** Everything in `docs/art-and-audio.md`: tilesets, sprites,
icons, particles, sounds and music; the UI theme; item tooltips for
relics; the lighting decision (design.md, Open questions).

**Done when.**

- [ ] Every placeholder in the asset list is replaced, and `CREDITS.md`
  lists every source and license.
- [ ] Headless screenshots of Market Cross, a barrow at each stage, a
  Claimant chase and the cleansing panel attached to the PRs.
- [ ] Each curse family has a distinct icon and aura colour,
  distinguishable in a greyscale screenshot by shape alone.
- [ ] Barrow ambience changes at every stage; stingers play once.
- [ ] Particle count stays under 2,000 in a five-player Wrath fight.

**Playtest.** Two players, sound on: can you tell the Wake stage with
your eyes shut?

**Risks.** No free pack fits the folk look; fallback: one paid pack in
a private repository (art-and-audio.md, Sourcing plan).

## M7: Launch

**Goal.** A balanced, load-tested world running on a server, with a
smooth first hour.

**Includes.** Balance of XP, Ward, Wake, prices and fees against the
pacing targets (design.md, Progression and economy); a load test; the
production deploy; onboarding polish (Pell's hints, first-run tooltips);
release notes and credits.

**Done when.**

- [ ] Balance scenario: a solo bot following the main quests reaches
  level 5 in 80-110 simulated minutes and level 10 in 4-6 hours.
- [ ] Economy check: in the 20-bot market scenario, average trade
  prices for tier 2 relics sit between 40% and 60% of value; if not,
  adjust the fence rate or the fee.
- [ ] Load test: 60 bots, 15 parties, all barrows, 30 simulated minutes,
  tick p99 under 50 ms and under 1,000 NPCs alive.
- [ ] The server deploys from `deploy/` and survives a restart with
  commissions, Ward and flags intact.
- [ ] A new player reaches Brinebarrow within 10 minutes in a timed
  playtest.

**Playtest.** An open evening with 15-20 people.

**Risks.** Load past measured numbers with many Wrath instances;
fallback: `maxInstances` 15 per barrow map and lower rising caps.
