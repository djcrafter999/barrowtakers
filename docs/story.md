# Barrowtakers: story

The world and the writing. Dialogue is summarized as beats with sample
lines; the game project writes the dialogue graphs. Ids are in
`docs/content.md`; rules (R1-R47) in `docs/design.md`.

## Premise

Marrowby is a market town that should not be rich. It sits on the edge
of the Saltmarsh Downs, where the old kings of the marsh lie in their
barrows with their grave goods, and for two hundred years the town has
lived by digging them up. Anyone can do it: the Reeve sells a takers'
charter for a tithe, the fence buys what comes out, and the old woman at
the Saltwell will break a curse for a fee. Everyone knows the goods are
cursed. Everyone has decided that is someone else's problem. The player
arrives as a new taker, with a shovel or a bell or a sling, and learns
the trade. Lately the curses are heavier, the barrows wake faster, and
every curse broken leaves a name in the cleanser's ear. Someone under
the Downs is collecting them.

## World

- **Setting:** a damp, chalky, coastal downland in a vaguely early
  medieval folk world. Salt marsh, sheep, long grass, standing stones,
  grey sea light. Marrowby is half-timbered and prosperous in a nervous
  way: too many charms over doors, too many bells.
- **History:**
  - The marsh kings were buried in barrows with their treasures. The
    barrow-wives, priestesses of the dead, bound each grave with curses
    and hid each king's true names inside the curses, so the dead could
    never be called up by name.
  - The last king, Saelred, would not die. When plague came his steward,
    Aldo Hasket, and the court buried him alive in the Long Barrow under
    a nailed lid, sealed with every binding the barrow-wives knew, and
    took his crown.
  - The crown was split and lost. Hasket's family founded Marrowby on
    the rest of Saelred's treasure and wrote the takers' charter, which
    opened every barrow except the Long Barrow to anyone who paid.
  - Over two centuries the barrows of the five older kings have been
    picked half clean. The cleansers of the Saltwell learned to break
    curses; each broken curse frees a name.
  - Saelred is not dead. He has been whispering through every curse on
    the Downs, and every name freed at the Saltwell weakens the bindings
    on his lid. Lately the knocking can be heard from the road.
- **Factions:**

| Faction | Wants | How it treats the player | npc faction |
|---------|-------|--------------------------|-------------|
| Marrowby (Reeve, traders, chapel) | Money from the barrows, and quiet | Friendly; every NPC has an angle | `town` |
| The Saltwell (Hessel, and Wenna's memory) | The dead laid properly | Friendly, demanding | `town` |
| The barrow dead (wights, guardians, kings) | To keep what is theirs | Hostile | `barrow` |
| The Downs (adders, marsh-hounds) | To be left alone | Hostile at close range | `wild` |
| Saelred | To get out | Hostile; speaks through curses and the Lid | `barrow` |

- **Places:**
  - **Marrowby:** the hub. The Lychgate, where takers wake after dying;
    Market Cross, where relics change hands; the Drowned Lamb, the
    fence's tavern; the Saltwell chapel, with its four salt circles;
    Quennell's Antiquities, a shop for the clean and respectable;
    Gessop's charm stall; Cray's smithy; the Reeve's Hall.
  - **Saltmarsh Downs:** the open land between town and barrows, the
    walk where takers decide who carries what.
  - **Brinebarrow** (Hrothmund the Salt-King): the first barrow, shallow
    and sandy, smelling of the sea.
  - **Reedbarrow** (Aelfrun the Reed Queen): half drowned, reeds growing
    out of the walls.
  - **Houndbarrow** (Cyneward the Hound-Lord): kennels and runs; his
    hounds were buried with him.
  - **Ashbarrow** (Eadric Ashhand): burned from inside long ago; the
    barrow-wife Wenna's shrine is here, and the Haskets hid something in
    its sealed vault.
  - **Twinbarrow** (Osred and Oswy): two wings that mirror each other;
    the twins were buried together because nobody could tell who killed
    whom.
  - **The Long Barrow** (Saelred): long and narrow, a processional way
    down to the Lid.

## Tone and voice

Wry folk horror. The town is funny, mercenary and a little ashamed of
itself; the barrows are quiet, cold and sad. Nobody says "curse" when
they can say "a bit of a weight" or "strings". Names are plain old
English-flavoured (Osric, Hessel, Pell, Wenna); places are compound
nouns (Brinebarrow, Market Cross). The dead speak little, in short
sentences. System lines are dry.

- Tallow: "Cursed? Love, everything's cursed. I just pay less for the
  honest ones."
- Hessel: "Salt, bell, and patience. You've brought one of the three.
  Pay me for the other two."
- A whisper on cleansing: "...*Wavebreaker*..." and the system line "You
  have learned one of Hrothmund's names (3 of 5)."

## Characters

| Character | Role | Where | Wants | Sample line |
|-----------|------|-------|-------|-------------|
| Reeve Osric Hasket | Sells charters; gives the main barrow quests; descendant of the steward | Reeve's Hall | The trade to go on, and Saelred's crown found and kept quiet | "A charter, a tithe, and don't bring anything back that bites. Mostly." |
| Mother Hessel | Cleanser at the Saltwell; the conscience of the story | Saltwell chapel | The dead laid, the takers alive, her fee paid | "Every name I free, I hear something knock. I'd like to know what." |
| Corvin Tallow | The fence | Drowned Lamb | Cheap relics, no questions | "Don't tell me what it does. It's cheaper if I don't know." |
| Ilberd Quennell | Antiquarian; collector of clean relics; historian | Quennell's Antiquities | A complete catalogue, and the truth about the Haskets | "Clean, catalogued and in a case. That is how a king should end." |
| Nan Gessop | Charm-wife | Market Cross | To sell a charm to everyone for everything | "A lead pin for the heavy ones, dear. Heavier than you think." |
| Tobin Cray | Smith | Smithy | Good iron from bad places | "Hound teeth temper well. Don't ask how I know." |
| Brother Amis | Keeper of the Lychgate | Lychgate | Fewer takers waking up on his slab | "Back again? Sit. You're paler than last time." |
| Old Pell | A retired taker; first voice a new player hears | Market Cross | One last look inside Reedbarrow | "Down a barrow, the bar at the top's the one to watch. When it goes red, you go home." |
| Wenna | The last barrow-wife, a shade | Ashbarrow shrine; the Lid | To finish the binding she could not finish | "We hid their names so no one could call them. Someone is calling." |
| Saelred the Unburied | The king under the Lid | The Long Barrow | Out | (through the Lid) "*Knock. Knock. Knock.*" / "Say my name." |
| Aldo Hasket (the Steward's Shade) | The steward who buried him, now the Long Barrow's guardian | The Long Barrow | To keep the lid shut forever | "He was dying. He was. He would have been." |

## Plot

### Act 1: The Takers' Charter (milestones M1 and M2)

The player wakes at the Lychgate (Amis: "You fell off the cart. They
all do.") and Old Pell sends them to Reeve Hasket. The Reeve asks them to
choose a calling and sells them a charter, then sends them round the
trade: Hessel, Tallow, Quennell. Their first lift is Brinebarrow:
shallow, sandy, a few crabs and the first wights. They feel a curse for
the first time and learn the two ways to be rid of one, fence and
cleanse. Hessel shows them what happens to the greedy by thinning their
Ward until a Claimant comes. In Reedbarrow they meet the Reed Queen's
drowners and, if they are greedy, the Queen herself. As they cleanse
relics, Hessel notes the names and grows uneasy: she hears knocking
when they come. The act ends when the player knows five names and the
Reeve, pleased with the tithes, extends their charter to the tier 2
barrows. Learned: the trade, the curses, that names come back.

### Act 2: Names in the Dark (milestone M4)

Houndbarrow and Ashbarrow are deeper and their relics need a stronger
rite, which Hessel teaches at name-rank 8. In Ashbarrow the player finds
the shrine of Wenna, the last barrow-wife, who tells them the names were
hidden on purpose and that someone is calling them. Wenna asks for her
comb back from Eadric's hearth. Quennell, who has long suspected the
Haskets, asks the player to break open Ashbarrow's sealed vault, where
the first Haskets hid their own ledger. The ledger records Saelred's
burial "while yet he breathed" and the splitting of the crown. At
name-rank 12 Hessel puts it together: every name freed loosens
Saelred's lid. The Reeve, told, does not deny it; he extends the charter
to tier 3 and asks the player to find the crown halves before anyone
else does. Learned: who is whispering, and that the town was built on a
live burial.

### Act 3: The Unburied King (milestone M5)

Twinbarrow's mirrored wings hold the twin kings and the way to the Long
Barrow (the twins were Saelred's grandfathers; their relics carry his
knock). In the Long Barrow the player walks the processional way to the
Lid and finds Wenna waiting there: the binding can be finished only by
speaking all five of Saelred's names to him when he is weakest, which
lays him instead of killing him (he cannot be killed; he was never
dead). Quennell confronts the player with a choice about the ledger:
expose the Reeve to the town, or take the Reeve's money and keep quiet.
The player learns Saelred's five names by cleansing his relics, then
brings a party into the Long Barrow, lets it wake to Wrath, beats
Saelred down, and speaks the names at the Lid. Saelred is laid. Each
laying drops half of his crown; cleansing both halves and bringing them
to Quennell makes the crown whole, and ends the story. Learned: the
dead stay down when they are named.

## Quests

### Act 1

### `barrowtakers:q_charter` - The Takers' Charter (main, milestone M1)

- **Giver:** Reeve Hasket (after the calling choice from M2; in M1 the
  Reeve gives it straight away).
- **Stages:** 1) talk to Mother Hessel; talk to Corvin Tallow; talk to
  Ilberd Quennell (any order). 2) Talk to the Reeve.
- **Rewards:** 20 groats, 50 XP.
- **Flags set:** `charter_tier` = 1.

### `barrowtakers:q_first_lift` - First Lift (main, milestone M1)

- **Giver:** Reeve Hasket. **Prerequisite:** q_charter.
- **Stages:** 1) custom `carry_out` (barrow = brinebarrow, count 3):
  leave Brinebarrow by the mouth carrying relics; counts the relics
  carried out. 2) Talk to the Reeve.
- **Rewards:** 30 groats, 80 XP.
- **Flags set:** none.

### `barrowtakers:q_two_ways` - Two Ways to Be Rid (main, milestone M1)

- **Giver:** Mother Hessel. **Prerequisite:** q_charter.
- **Stages:** 1) custom `sold_to_fence` (1) and custom `cleansed` (1),
  any order. 2) Talk to Hessel.
- **Rewards:** tonic_small x3, 80 XP.
- **Flags set:** none.

### `barrowtakers:q_the_claim` - What Comes for the Greedy (main, milestone M2)

- **Giver:** Mother Hessel. **Prerequisite:** q_two_ways.
- **Stages:** 1) Hessel's dialogue runs `ward_test` (the player must be
  carrying a cursed relic; otherwise she says to come back with one).
  2) Custom `claim_survived`: the player's Claimant dies or fades while
  the player lives. 3) Talk to Hessel.
- **Rewards:** grave_salt x2, 120 XP.
- **Flags set:** none.

### `barrowtakers:q_salt_names` - Three Names of Salt (main, milestone M2)

- **Giver:** Mother Hessel. **Prerequisite:** q_two_ways.
- **Stages:** 1) flag objective: at least 3 of the five `name_` flags
  of Brinebarrow relics. 2) Talk to Hessel.
- **Rewards:** salt_knot, 150 XP.
- **Flags set:** none.

### `barrowtakers:q_reed_queen` - The Reed Queen's Bower (main, milestone M2)

- **Giver:** Reeve Hasket. **Prerequisite:** q_first_lift.
- **Stages:** 1) reach the trigger `throne_reedbarrow`. 2) custom
  `carry_out` (reedbarrow, 3). 3) Talk to the Reeve.
- **Rewards:** 60 groats, 200 XP.
- **Flags set:** none.

### `barrowtakers:q_downs_remember` - The Downs Remember (main, milestone M2)

- **Giver:** Reeve Hasket. **Prerequisite:** q_reed_queen, q_salt_names.
- **Stages:** 1) flag objective: name-rank at least 5 (the curses module
  keeps a `name_rank` flag equal to the count). 2) Talk to the Reeve.
- **Rewards:** 100 groats, 250 XP.
- **Flags set:** `charter_tier` = 2. Act 1 ends.

### Act 2

### `barrowtakers:q_hound_lord` - The Hound-Lord's Kennels (main, milestone M4)

- **Giver:** Reeve Hasket. **Prerequisite:** q_downs_remember.
- **Stages:** 1) kill `barrowtakers:kennel_guardian` (1). 2) custom
  `carry_out` (houndbarrow, 2). 3) Talk to the Reeve.
- **Rewards:** 150 groats, 600 XP.

### `barrowtakers:q_rank_eight` - The Second Rite (main, milestone M4)

- **Giver:** Mother Hessel. **Prerequisite:** q_downs_remember.
- **Stages:** 1) flag objective: `name_rank` at least 8. 2) Talk to
  Hessel, who "teaches the second rite" (a line; the rank gate itself is
  R28).
- **Rewards:** iron_nail, 400 XP.

### `barrowtakers:q_ash_and_oath` - Ash and Oath (main, milestone M4)

- **Giver:** Mother Hessel. **Prerequisite:** q_downs_remember.
- **Stages:** 1) reach `wenna_shrine` in Ashbarrow. 2) Talk to Wenna.
- **Rewards:** 500 XP.
- **Flags set:** `met_wenna`.

### `barrowtakers:q_wennas_comb` - Wenna's Comb (main, milestone M4)

- **Giver:** Wenna. **Prerequisite:** q_ash_and_oath.
- **Stages:** 1) collect `barrowtakers:wenna_comb` (from the Hearth
  Throne room cist through `quest_drop`). 2) Talk to Hessel (Wenna's
  comb goes on the Saltwell altar).
- **Rewards:** rowan_tooth, 600 XP.

### `barrowtakers:q_hasket_ledger` - The Hasket Ledger (main, milestone M4)

- **Giver:** Ilberd Quennell. **Prerequisite:** q_downs_remember.
- **Stages:** 1) collect `barrowtakers:hasket_ledger` (in Ashbarrow's
  sealed vault, behind a seal-stone). 2) Talk to Quennell.
- **Rewards:** 200 groats, 700 XP.
- **Flags set:** `read_ledger`.

### `barrowtakers:q_who_whispers` - Who Whispers Through the Curses (main, milestone M4)

- **Giver:** Mother Hessel. **Prerequisite:** q_wennas_comb,
  q_hasket_ledger.
- **Stages:** 1) flag objective: `name_rank` at least 12. 2) Talk to
  Hessel. 3) Talk to the Reeve.
- **Rewards:** 1,000 XP.
- **Flags set:** `charter_tier` = 3. Act 2 ends.

### Act 3

### `barrowtakers:q_twin_kings` - Two Crowns, One Grave (main, milestone M5)

- **Giver:** Reeve Hasket. **Prerequisite:** q_who_whispers.
- **Stages:** 1) kill `barrowtakers:twin_guardian`. 2) custom
  `carry_out` (twinbarrow, 2). 3) Talk to the Reeve.
- **Rewards:** 300 groats, 1,500 XP.

### `barrowtakers:q_long_barrow` - The Long Barrow (main, milestone M5)

- **Giver:** Mother Hessel. **Prerequisite:** q_who_whispers.
- **Stages:** 1) reach `lid_reached` (Long Barrow -2). 2) Talk to
  Wenna at the Lid.
- **Rewards:** 1,500 XP.

### `barrowtakers:q_reeves_secret` - The Reeve's Secret (main, milestone M5)

- **Giver:** Ilberd Quennell. **Prerequisite:** q_long_barrow,
  `read_ledger`.
- **Stages:** 1) Talk to the Reeve with the ledger. Choice: **expose**
  (the Reeve resigns as Reeve in name; town NPCs mention it; Hessel
  "keeps the charter" in dialogue) or **keep silent** (the Reeve pays
  500 groats). 2) Talk to Quennell.
- **Rewards:** expose: gravewarden_helm; silent: 500 groats; both:
  1,000 XP.
- **Flags set:** `ending_exposed` or `ending_silent` (exactly one), and
  `ending_chosen`, which stage 1 waits for.

### `barrowtakers:q_names_of_saelred` - Five Names Under the Lid (main, milestone M5)

- **Giver:** Wenna. **Prerequisite:** q_long_barrow.
- **Stages:** 1) flag objectives: the five Saelred name flags
  (`name_nail_bracelet`, `name_lid_tablet`, `name_last_breath_flask`,
  `name_unrung_bell`, `name_burial_chain`). 2) Talk to Wenna.
- **Rewards:** wax_plug, 2,000 XP.

### `barrowtakers:q_the_laying` - The Laying (main, milestone M5)

- **Giver:** Wenna. **Prerequisite:** q_long_barrow (not
  q_names_of_saelred: a player without the names can be in the party
  that lays him).
- **Stages:** 1) custom `laid_saelred`: be in the instance when Saelred
  is laid (R46). 2) Talk to Wenna.
- **Rewards:** 3,000 XP, the title "Layer of Kings" (a flag the name
  tag reads).
- **Flags set:** `laid_saelred`.

### `barrowtakers:q_crown_whole` - The Crown Made Whole (main, milestone M5)

- **Giver:** Ilberd Quennell. **Prerequisite:** q_the_laying.
- **Stages:** 1) custom `cleansed_item` for crown_half_sun and for
  crown_half_moon (the player's own rites; the halves may come by
  trade). 2) Talk to Quennell.
- **Rewards:** 1,000 groats, 2,000 XP. The story ends.
- **Flags set:** `crown_whole`.

### Side quests

### `barrowtakers:q_tallows_fancy` - Tallow's Fancy (side, milestone M2)

- **Giver:** Corvin Tallow. **Prerequisite:** q_charter.
- **Stages:** collect `barrowtakers:sea_glass_eye` (cursed) x1; talk to
  Tallow, who takes it.
- **Rewards:** 60 groats, lead_pin.

### `barrowtakers:q_gessops_salt` - Salt for Salt (side, milestone M3)

- **Giver:** Nan Gessop. **Prerequisite:** q_the_claim.
- **Stages:** collect grave_salt x3; talk to Gessop, who takes them.
- **Rewards:** blind_eye.

### `barrowtakers:q_amis_rest` - Brother Amis's Rest (side, milestone M2)

- **Giver:** Brother Amis. **Prerequisite:** q_charter.
- **Stages:** kill `barrowtakers:brine_wight` x12; talk to Amis.
- **Rewards:** tonic_small x5, 200 XP.

### `barrowtakers:q_pells_last_run` - Pell's Last Run (side, milestone M2)

- **Giver:** Old Pell. **Prerequisite:** q_first_lift.
- **Stages:** reach `pell_mark` (a carved P in Reedbarrow -1, where
  Pell lost his partner); talk to Pell.
- **Rewards:** 80 groats, 250 XP.

### `barrowtakers:q_crays_iron` - Teeth for the Forge (side, milestone M4)

- **Giver:** Tobin Cray. **Prerequisite:** q_downs_remember.
- **Stages:** collect `barrowtakers:hound_tooth` x8; talk to Cray.
- **Rewards:** iron_cap, 400 XP.

### `barrowtakers:q_catalogue` - Quennell's Catalogue (side, milestone M3)

- **Giver:** Ilberd Quennell. **Prerequisite:** q_two_ways.
- **Stages:** custom `sold_family_clean` for each of the six families;
  talk to Quennell.
- **Rewards:** 300 groats, 800 XP. Starts the endgame catalogue (flags
  `cat_<relic>` for every clean relic sold; Quennell's dialogue counts
  them and gives the title "Keeper of the Catalogue" at 37).

### Repeatable contracts

### `barrowtakers:q_claimant_bounty` - Claimant Bounty (repeatable, milestone M3)

- **Giver:** Reeve Hasket. **Prerequisite:** q_the_claim. Once per hour.
- **Stages:** custom `claimant_helped` (1, R21); talk to the Reeve.
- **Rewards:** 40 groats, grave_salt, 100 XP x level.

### `barrowtakers:q_cleansing_contract` - Cleansing Contract (repeatable, milestone M3)

- **Giver:** Mother Hessel. **Prerequisite:** q_two_ways. Once per
  market day.
- **Stages:** custom `cleansed_commissioned` (2); talk to Hessel.
- **Rewards:** 30 groats and 80 XP per tier of the lower-tier relic.

### `barrowtakers:q_hush_bounty` - Risen and Back (repeatable, milestone M3)

- **Giver:** Reeve Hasket. **Prerequisite:** q_reed_queen. Once per
  hour.
- **Stages:** custom `carry_out_risen` (1): carry a relic out of a
  barrow instance whose Wake reached Risen; talk to the Reeve.
- **Rewards:** 50 groats, 150 XP.

## Dialogue beats

- **Reeve Hasket (`barrowtakers:dlg_reeve`).** First talk: chooses a
  calling (three options with one line each; confirm; R1). Then the
  charter. Between acts: "Tithes are up. You're doing well. Don't do too
  well." After `read_ledger`: he goes quiet, then: "Every town is built
  on something buried." In q_reeves_secret: the choice; if exposed, his
  later greeting is "Taker." and nothing else; if silent, "Our
  arrangement stands." Bounties are offered on a separate branch.
- **Mother Hessel (`barrowtakers:dlg_hessel`).** Cleansing branch always
  first ("Something to put down?") and opens the cleansing panel. Lore
  branches unlock with name-rank: at 3 she mentions the knocking; at 8
  the second rite; at 12 she names Saelred. In q_the_claim she runs
  `ward_test` with a warning: "This will hurt your nerve, not your
  skin. Stand somewhere open." Tonics branch opens her shop.
- **Corvin Tallow (`barrowtakers:dlg_tallow`).** Opens the fence shop.
  Gossip lines rotate on commission families ("Quennell wants Brine
  today. I don't. Funny, that."). After the Reeve is exposed: "Bad for
  business, honesty."
- **Ilberd Quennell (`barrowtakers:dlg_quennell`).** Opens his shop and
  names today's commissions. Catalogue progress. Act 2: suspicion of
  the Haskets and the ledger quest. Act 3: the confrontation set-up and
  the crown.
- **Nan Gessop (`barrowtakers:dlg_gessop`).** One line per charm on what
  it wards. Opens shop.
- **Wenna (`barrowtakers:dlg_wenna`).** At the shrine: the barrow-wives'
  bindings and the hidden names; the comb. At the Lid: how to lay a
  king; "When he kneels, say all five. Not four. Four is an invitation."
- **The Lid (`barrowtakers:dlg_lid`).** Outside the kneel window:
  scratching and "Say my name." Inside the kneel window, a player with
  all five names sees "Speak the five names" which runs `lay_saelred`;
  a player without them sees only "You don't know enough of him."
- **Old Pell, Brother Amis, Tobin Cray.** Short and warm; tutorial hints
  (Pell on Wake, the next step of Act 1 and hawking, Amis on death and Ward, Cray on gear tiers).
- **After the Laying (`laid_saelred`).** Old Pell ("Saelred's laid. What
  now?") sends the taker back down for Wrath runs and to carry newer
  takers to a laying; Quennell ("What is left for a taker now?") names
  the catalogue and the crown halves.

## Endings and endgame

The story ends when the player lays Saelred and makes the crown whole.
The ending flag (`ending_exposed` or `ending_silent`) changes the
Reeve's, Tallow's and Hessel's lines. Afterwards players keep going:
Wrath runs in every barrow for regalia and crown halves (top trade
goods, since only rank-28 takers can cleanse halves), the catalogue of
37 clean relics, commissions and contracts, Claimant bounties, levelling
to 15, and carrying newer takers through the Long Barrow so that they
can be present at a laying.
