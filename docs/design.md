# Barrowtakers: design

What the game is. Read this before changing the game, and keep it
current: when a rule, map or system changes, change it here in the same
commit. Plans and bugs are issues in this repository, not notes here.

Content ids are `barrowtakers:<name>` and are listed in
`docs/content.md`. The world and quests are in `docs/story.md`.

## Pitch

Barrowtakers is a co-op dungeon extraction game about grave goods that
fight back. Parties of one to five licensed grave-robbers ("takers")
walk out of the market town of Marrowby onto the Saltmarsh Downs, break
into the barrow of a forgotten king, and grab what they can while the
barrow slowly wakes around them. Every relic they carry out is worth a
lot and carries a curse: it slows them, bleeds them, weakens them, draws
the dead to them, or makes the barrow wake faster. Worse, every cursed
relic drains the carrier's Ward, and when Ward runs out a Claimant comes
for them, even in the middle of town. Back in Marrowby a taker decides
what to do with each relic: sell it cheap to the fence, pay to cleanse
it in a rite only experienced takers may perform, or hand it to another
player who can bear that curse better. The market is a game of hot
potato with strings attached. It is for groups of friends who like
extraction tension and for players who enjoy haggling; it is fun because
every relic is a small decision with a clock on it, and because other
players are the best way out of a bad bargain.

## Pillars

1. **The loot fights back.** A relic's value always comes with a cost
   that ticks while you hold it. No relic is just a number.
2. **Get out before it wakes.** Inside a barrow, staying longer always
   pays more and always gets more dangerous, and the party can read
   exactly how dangerous from one bar.
3. **Other takers are the way out.** Trading a curse to someone who can
   bear it, helping a stranger kill their Claimant, buying a relic you
   can cleanse and they can't: the town is where multiplayer pays.
4. **Readable curses.** Each curse family has one colour, one icon and
   one line of effect. A player should know what a relic will do to
   them before they pick it up.

## Players and sessions

- **Players per world:** 20-60 online. Everyone shares Marrowby and the
  Saltmarsh Downs; each party has its own copy of a barrow.
- **How players relate:** co-op inside barrows (parties up to 5);
  cooperative and mercantile in town (trade, Claimant bounties, hawking
  relics in global chat). No player can hurt another player.
- **First 10 minutes:** a new taker wakes at the Lychgate, is pointed by
  Old Pell to Reeve Hasket, chooses a calling (Spade, Bell or Sling),
  gets a takers' charter, meets the fence, the cleanser, the
  antiquarian and the charm-wife in one short walk, then crosses the
  Downs to Brinebarrow, lifts a relic, feels its curse at once (a grey
  anvil icon and slower steps), and gets out.
  Old Pell's "Where to now?" names the next step until both ways to be
  rid of a relic are learned (Two Ways to Be Rid). Target: Brinebarrow
  within 10 minutes. `tests/onboarding.test.ts` models a slow player
  (130 words a minute, every walk taking three times as long) at 9.6
  minutes, or 11.3 if every page is read again each time it comes back;
  no real player has been timed yet (#92).
- **A typical session (45-90 minutes):** buy salt and a charm in town;
  form or join a party; do two or three barrow runs of 10-15 minutes
  each; between runs sell to the fence, queue at the Saltwell for a
  cleansing, trade relics with other takers, collect a commission bonus
  from the antiquarian; log off with nothing cursed in the bag.
- **Long-term goals:** learn the names of the kings (name-rank unlocks
  cleansing of better relics), reach the deeper barrows, finish the
  three acts and lay King Saelred, complete Quennell's Catalogue of all
  37 clean relics, and farm Wrath runs for regalia and crown halves.

## Core loop

- **Minute to minute (in a barrow):** move room to room, break cists and
  seal-stones for relics, fight wights as they rise, watch the Wake bar
  and each other's Ward, and decide when to turn back to the mouth.
- **Session loop (barrow to town and back):** run a barrow, carry relics
  out, then for each relic choose: fence it (fast, 35%), cleanse it
  (40% fee, a wait at the Saltwell, full price from Quennell and a
  king's name), or trade it to another player. Spend on charms, salt and
  gear. Go again.
- **Long loop:** names raise name-rank, which opens cleansing of tier 2
  and tier 3 relics and gates the story; the charter opens deeper
  barrows act by act; the Laying of Saelred ends the story; Wrath runs
  and the Catalogue carry the endgame.

## Rules

Each rule is enforced by config or a script and has a scenario test (see
`docs/backlog.md`, last section, for which issue tests which rule).

### Characters

- **R1** A new character chooses one calling, Spade, Bell or Sling, by
  talking to Reeve Hasket. The choice is stored in the `calling` flag
  and can never be changed; the Reeve refuses a second choice.
- **R2** A calling learns its four skills at levels 1, 3, 6 and 10, and
  never another calling's skills.
- **R3** Stats: health = 60 + 10 per level above 1 + 4 per might;
  focus = 40 + 3 per level above 1 + 3 per wit; ward = 100 + 2 per
  nerve; attack = 4 + 1.5 per level above 1 + 1 per might + 0.5 per
  wit; defense = 2 + 1 per level above 1 + 0.5 per nerve. Attributes
  might, nerve and wit start at 5 and gain 1 per level. Callings add +2
  might (Spade), +2 nerve (Bell) or +2 wit (Sling), re-applied on every
  entry. Maximum level 15.
- **R4** A player who dies respawns at the Lychgate in Marrowby after
  5 s with full health and focus. Ward is not changed by death.

### Relics and curses

- **R5** Every cursed relic is an item tagged `relic`, `cursed`, one
  family tag (`leaden`, `brine`, `gnawing`, `feeble`, `wightsworn`,
  `whispering`), one weight tag (`weight1` to `weight4`),
  `grasping` if it grasps, `rank<N>` when its cleanse rank is above 0
  (R28), `whispers:<name>` for the king's name it holds (R29), and
  `regalia` or `crown` for the relics that hold none. Its family, weight, king, value and cleanse
  rank are listed in `docs/content.md` and never change. Two copies of
  the same relic are always identical.
- **R6** While a character has one or more cursed relics of a family
  in their bag, they have that family's curse status, with stacks equal
  to the number of such relics, at most 3. The curses module
  re-evaluates within 1 tick of any bag change (pickup, trade, sale,
  cleansing, use, drop, loss) and when a character enters the world.
- **R7** **Leaden** (grey anvil): the carrier's time to walk one tile is
  20% longer per stack.
- **R8** **Brine** (blue drop): the carrier's maximum health is 10%
  lower per stack.
- **R9** **Gnawing** (red teeth): the carrier takes 1 damage every 4 s
  per stack. It can kill.
- **R10** **Feeble** (cracked blade): the carrier's attack is 15% lower
  per stack.
- **R11** **Wightsworn** (pale eye): every barrow creature within 8
  tiles that has line of sight to a Wightsworn carrier switches its
  target to that carrier on its next think (most stacks first, then
  nearest). The carrier's attack is 10% higher per stack. It is the one
  curse some players want.
- **R12** **Whispering** (open mouth): while the carrier is inside a
  barrow, the barrow's Wake rises by 1 every 30 s per stack (counted
  on the barrow's own 30 s beat, over everyone inside). Outside
  barrows it does nothing but weigh.
- **R13** **Grasping** (a hand, drawn on top of the family icon): the
  relic cannot be sold to the fence or dropped. If it leaves the bag in
  any way other than trade, cleansing, death or the Claim, it returns to
  the same character's bag within 1 tick, with the system line "The
  <relic> crawls back into your pack."
- **R14** A charm in the `neck` equipment slot wards its family: the
  wearer gets no status from that family, and that family's relics
  count half weight towards Ward drain (R16). One charm at a time. A
  charm is an item tagged `charm` and `ward_<family>`.
- **R15** Each cursed relic has a clean twin (`<relic>_clean`) made only
  by cleansing. A clean relic has no curse, no weight and the tags
  `relic`, `clean` and its king, and its description names the king and
  the name it whispered.

### Ward and the Claim

- **R16** Ward drains each second by W / 120, where W is the summed
  weight of the cursed relics in the bag, warded families counted half.
  It drains only while the character is in the world.
- **R17** With W = 0, Ward regenerates 1 every 6 s; while standing on a
  Saltwell chapel tile, 1 per second. Ward never regenerates while
  W > 0.
- **R18** When Ward falls to 30 or below, the player gets the system
  line "Your Ward is thin. Something has noticed." once per crossing,
  and the Ward widget pulses until Ward is above 30 again.
- **R19** When Ward reaches 0 while the character carries a cursed
  relic, a Claimant spawns on the nearest free
  tile within 4 tiles of the carrier, in the carrier's instance. It is
  hostile, it attacks only its carrier (a combat rule forbids any other
  target), and anyone may attack it. It walks a tile in 1.25 times a
  player's normal walking time, so an unburdened player can outpace it
  and a Leaden one cannot. Its level is the carrier's level + 2 and its
  health three times a normal NPC of that level. A carrier has at most
  one Claimant.
- **R20** If the Claimant kills its carrier, the carrier's heaviest
  cursed relic (ties: highest value, then first in the bag) is destroyed
  ("returned to the barrow"), the Claimant despawns, and the carrier's
  Ward is set to 50 when they respawn.
- **R21** If the carrier has no cursed relic for 3 s, the Claimant fades
  with no loot. If the Claimant is killed, it drops one grave-salt
  owned by everyone who damaged it, the carrier's Ward is set to 40,
  and every player who damaged it and is not its carrier gets one count
  of the Claimant bounty (the repeatable `barrowtakers:q_claimant_bounty`)
  if they have it.
- **R22** Logging out despawns the carrier's Claimant. If Ward is 0 when
  they enter the world again, a new Claimant spawns after 10 s.
- **R23** Grave-salt (`barrowtakers:grave_salt`) restores 25 Ward and
  applies the `salted` status for 10 minutes. While salted, using
  grave-salt is refused with "The salt has no more to give you yet."
  and the salt is not used up.

### Selling and cleansing

- **R24** Corvin Tallow, the fence, buys every non-grasping cursed relic
  at 35% of its value, and nothing else. He sells nothing.
- **R25** Ilberd Quennell, the antiquarian, buys clean relics at 100% of
  their value, and nothing else. He sells nothing.
- **R26** A market day is 2 hours of server time. At the start of each
  market day two different curse families are commissioned, rolled with
  the seeded RNG and kept across restarts. Selling a clean relic of a
  commissioned family to Quennell pays a bonus of 50% of its value on
  top. The new commissions are announced on the global channel as a
  system line, and Quennell's dialogue names them. (Server time is
  counted while the server runs; a restart keeps the day, its families
  and the time already spent. Tallow's gossip names one of them.)
- **R27** Cleansing: a player asks Mother Hessel, chooses a cursed relic
  from their bag in the cleansing panel, and pays 40% of its value
  (rounded down). They then have 60 s to step onto a free Saltwell
  circle (there are 4) and must stand on it for 10 s per weight point.
  Stepping off, dying, logging out, the relic leaving the bag, or the
  60 s running out cancels the rite and refunds the fee in full. On
  completion the cursed relic is replaced in the same bag slot by its
  clean twin. One rite per player at a time; one player per circle.
  (M1: the rite is paid in Hessel's cleansing panel; the four circles
  are the `saltwell_circle` tiles of the chapel. A Drowned Cup costs 18.)
- **R28** A relic can be cleansed only if the player's name-rank is at
  least the relic's cleanse rank: 0 for tier 1, 8 for tier 2, 18 for
  tier 3 and regalia, 28 for crown halves. Hessel's panel shows
  ineligible relics greyed, with the rank needed ("Needs 18 names"),
  and refuses to begin their rite.
- **R29** The first time a character cleanses a given barrow relic,
  they learn the king's name it holds (flag `name_<relic>` set to 1) and
  see it as a whisper line ("As the strings leave it, the Tide-Torc
  whispers a name: Saltfather."). Name-rank is the number of such flags
  (0-30), kept in the flag `name_rank` for dialogue and quests; each
  king's own count is kept in `names_<king>` with the line "You have
  learned one of Hrothmund's names (3 of 5)." Cleansing the same relic again gives no name. Regalia and
  crown halves hold no names.
- **R30** Cleansing a relic gives 15 XP per weight point.

### Barrows and Wake

- **R31** Each barrow map is `perParty`. Wake (0-100) belongs to the
  instance and starts at 0 when the instance opens. A party member who
  re-enters a running instance finds its Wake unchanged. A taker who
  logs out inside and comes back within 5 minutes is back in the same
  instance; a disconnected character does not count as inside (no
  Wake, rising or scaling for it). Instances are
  released 5 minutes after they empty, and their Wake with them.
- **R32** Wake rises by 1 every 24 s while at least one player is inside;
  by 2 for each relic picked up from the ground in the barrow (each
  ground item counts once, however many times it changes hands); by 4
  for each seal-stone broken; and by Whispering (R12). It never passes
  100.
- **R33** Stages: Sleeping 0-24, Stirring 25-49, Waking 50-74, Risen
  75-99, Wrath 100. Stages only rise: lowering Wake (Hush, a king's
  death) delays the next stage but never returns to an earlier one.
  Entering a stage shows a system line and plays its stinger to everyone
  inside.
- **R34** Rising dead: in Stirring, every 45 s one wight rises from each
  of the 2 graves nearest to any player (at most 12 risen alive); in
  Waking, every 30 s from 3 graves (at most 18); in Risen and Wrath,
  every 20 s from 4 graves (at most 24). On reaching Risen the barrow's
  guardian spawns once at its guardian spot.
- **R35** Wrath: the barrow's king rises in the throne room, and the
  earthfall tiles listed in the map's properties become walls for 90 s,
  sealing the way to the mouth; then they clear. If the king dies, Wake
  is set to 60, the king's loot drops (its regalia among it), and the
  king does not rise again in that instance. Twinbarrow has two kings,
  Osred and Oswy, who rise together at their two thrones; Wake goes to
  60 and their loot (the Twin Circlets) drops only when the second of
  them dies.
- **R36** Hush (the Bell skill `barrowtakers:hush`) lowers the Wake of
  the caster's instance by 8, at least to 0. Outside a barrow it fails
  with "There is nothing here to hush." and its cooldown is not spent.
- **R37** Every barrow creature spawned in a barrow instance (spawner,
  rising or king) gets +25% maximum health for each player in the
  instance beyond the first, counted when it spawns. (Creatures placed
  as the instance opens, before anyone is inside, are not scaled; the
  Claimant keeps its own rule, R19.)
- **R38** When a player dies inside a barrow, every relic in their bag
  drops on their death tile, owned by their party (or by them alone)
  for the ownership window, and stays 10 minutes. Nothing else drops.
  A system line tells them so, and to come back within five minutes: an
  empty barrow is released then (R31).
- **R39** A run ends when the last taker leaves the barrow instance.
  If anyone carried relics out by the mouth, everyone who took part in
  the run gets one run summary as system lines: relics carried out by
  each member, their total value, the highest Wake reached and the run's
  length. Each taker who leaves by the mouth with relics fires
  `barrows:carriedOut` (quests count it). A taker who died carries
  nothing out.
- **R40** A barrow mouth refuses a player whose charter tier (flag
  `charter_tier`) is below the barrow's tier, with "Your charter does not
  run that far, taker." Each party member is checked alone. (Each mouth
  on the Downs is a trigger `<barrow>_mouth`; the barrows module checks
  the charter and sends the taker to the barrow's `entry` spot, by the
  barrow map's instance policy. A barrow not built yet takes its tier
  from the Downs map's `mouths` property, so the charter still speaks
  before "This barrow is not open.") Tier 1 comes
  with the charter (`barrowtakers:q_charter`), tier 2 at the end of
  Act 1, tier 3 at the end of Act 2.
- **R41** Barrow creatures are faction `barrow`, hostile to players.
  Marrowby has no hostile creatures. On the Downs only adders and
  marsh-hounds are hostile.

### Market and chat

- **R42** Trade moves cursed and clean relics like any other item.
  After a completed trade, both players' curse statuses and Ward drain
  match their new bags within 1 tick (R6, R16).
- **R43** `/hawk <bag slot> <price>` posts one global system line:
  "<player> hawks <relic> (<family>, weight <w>, rank <r>) for <price>
  groats at <place>." It is refused for empty slots and non-relic
  items, and allowed once per 60 s per player. Bag slots count from 1.
  The place is a named area of the map (the Market Cross square) or
  else the map's name (map property `place`). A clean relic reads
  "(clean, once <family>)" instead of family, weight and rank.
- **R44** Gaining or losing a curse family shows a system line to the
  carrier ("The Gull Brooch's curse settles on you: Leaden." /
  "Leaden lifts."). Only a change to the bag or to what is worn speaks
  (a charm put on lifts its family too); a map change or a respawn,
  which re-make the curse statuses, says nothing.

### Story and progression

- **R45** Quests start only from dialogue. Acts are gated by
  `charter_tier` and quest prerequisites as `docs/story.md` lists.
  Custom objectives are reported by the game's modules:
  `carry_out_<barrow>` (barrows: each relic carried out by the mouth),
  `carry_out_risen` (barrows: once per taker leaving by the mouth with
  relics from a run whose barrow reached Risen), `sold_to_fence`
  (curses: each cursed relic sold to Tallow), `cleansed` (curses: each
  finished rite), `cleansed_<item>` (curses: each finished rite, by the
  relic it cleansed), `cleansed_commissioned` (curses: each finished rite on
  a relic of a commissioned family), `laid_saelred` (barrows: R46) and
  `claimant_helped` (curses: R21).
  Repeatable contracts wait an hour of server time, or a market day,
  between hand-ins; the curses module keeps that time.
- **R46** The Laying: in the Long Barrow at Wrath, when Saelred's
  health falls below 25% he kneels at the Lid, cannot be attacked and
  does not attack for 30 s. If, in that time, a player in the instance
  who knows all five of Saelred's names (flags `name_nail_bracelet`,
  `name_lid_tablet`, `name_last_breath_flask`, `name_unrung_bell`,
  `name_burial_chain`) talks to the Lid and speaks them, Saelred is laid:
  he despawns, his loot drops (one crown half), every player in the
  instance gets the flag `laid_saelred` and progress on
  `barrowtakers:q_the_laying`. If nobody does, he rises again at 50%
  health. He cannot be killed outright. (The barrows module keeps the
  window: he kneels on the hit that takes him under 25%, on the free
  tile beside the Lid, with the `kneeling` status; a combat rule stops
  every attack on him or by him while he kneels. The Lid's dialogue
  offers the names only to a taker who knows all five, while he kneels.
  Laying him also sets Wake 60, as a king's death does (R35). If
  anything kills him outright he gets up at his coffin's foot a second
  later at 50%.)
- **R47** XP comes from kills (each NPC's `xp`, to everyone who damaged
  it), cleansing (R30) and quests. Lifting, selling and trading give
  none.

## Systems

### Stats (stats module)

Attributes might, nerve, wit. Resources health (public bar, regen 1/s
out of combat), focus (regen 3/s) and ward (no engine regen; the curses
module drains and restores it). Derived attack and defense. Formulas in
R3. Max level 15. XP from each level to the next (`XP_TO_NEXT` in
`flagstone.config.ts`, set by the M7 balance pass):

| Level | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 |
|-------|---|---|---|---|---|---|---|---|---|----|----|----|----|----|
| XP to next | 100 | 300 | 600 | 1,000 | 1,150 | 1,250 | 1,350 | 1,500 | 1,650 | 2,100 | 2,900 | 4,000 | 5,300 | 6,600 |

### Callings (game-local `callings`)

| Calling | Role | Bonus | Skills (levels 1, 3, 6, 10) |
|---------|------|-------|-----------------------------|
| Spade | Front line, digger | +2 might | Spadework, Shore Up, Bury, Earthbreaker |
| Bell | Support, Wake control | +2 nerve | Toll, Knell, Hush, Passing Bell |
| Sling | Ranged, control | +2 wit | Sling Stone, Pepper Shot, Tripline, Volley |

Bell's Passing Bell restores 10 Ward to allies within 3 tiles; it is the
only Ward healing besides salt and the Saltwell. Skill numbers are in
`docs/content.md`.

The Reeve's first talk with a new taker is the choice: three answers,
one line each, then a confirm. The `calling` flag holds 1 (Spade), 2
(Bell) or 3 (Sling). The kit is the calling weapon and a waxed jerkin,
both equipped, and 20 groats. The charter is offered only after the
choice. Sling players have basic attack range 5.

Each calling has its own look, set from the choice on and on every map
(the callings module puts the calling's `sprite` on the character): the
Spade carries a long spade, the Bell wears a hood and pale robe, the
Sling a leather jerkin and a red head-cloth. A taker with no calling
yet wears the plain `character` sprite.

Titles: the flag `title_layer_of_kings` (a reward of q_the_laying) gives
"Layer of Kings"; `title_keeper` (set by the curses module when the
37th clean relic is catalogued, with the line "...You are a Keeper of
the Catalogue.") gives "Keeper of the Catalogue". The first earned in
that order is shown: the name tag turns gold (the engine draws no title
text yet, docs/engine-notes.md).

Endings: with `ending_exposed` or `ending_silent` the Reeve, Tallow and
Hessel greet the taker with that ending's line (`hello_exposed`,
`hello_silent`: the same answers as `hello`).

### Curses (game-local `curses`)

Owns R5-R30, R42-R44. Watches bag and equipment changes; keeps one
status per family (`barrowtakers:curse_<family>`) with stacks equal to
the carried count; changes walking time for Leaden; retargets barrow
creatures for Wightsworn; keeps the Whispering stacks that the
barrows module reads for R12; shows the R44 lines; drains and restores Ward each second; spawns and drives the
Claimant; runs the cleansing panel and rite; keeps commissions and
market days in its key-value store; adds the `/hawk` command; pays the
commission bonus on `shops:sold`.

It also shows the curses: each carried family puts a steady emitter of
motes in its colour on the carrier (`fx_curse_<family>`), with a
second one (`fx_curse_<family>_more`) from 2 stacks. The motes glow and
fade where they appear and do not drift. Over another taker's name
stand the same families' icons, as on that taker's own chips, with a
pale bar under an icon from 2 stacks (`modules/curses/signs.ts`); they
hold still and stay clear of a barrow's darkness. A Claimant trails
`fx_claimant` smoke; a finished rite bursts `fx_cleanse` salt. Five
takers carrying all six families at 3 stacks through a Wrath fight show
at most about 600 particles at once (`tests/particles.test.ts`), well
under the 2,000 cap.

### Barrows (game-local `barrows`)

Owns R31-R41. Keeps Wake per barrow instance in its store, raises it
from time, pickups, seal-stones and Whispering; changes stages; rises
wights from graves; spawns the guardian and the king; seals and clears
earthfall with the tile override layer; scales creature health by party
size; drops relics on death; posts run summaries; checks the charter at
each mouth. HUD widget: Wake bar with stage name. Sound: a stinger once
per stage entered, an ambience loop per stage on the client (quiet once
Saelred is laid, when the Laying choir plays), knocks under the Lid; each
map loops its own music (`music` property). Light: a lantern on each taker
inside a barrow (lighting module).

### Fights

Combat is the engine's swing timer (1.5 s) plus calling skills. Barrow
creatures are slow and hit hard; wights rise in numbers rather than
being strong one by one. Kings have two or three skills each, run by
their think scripts. Players cannot fight players.

### Shops and economy

Currency: groats. Shops: Tallow (fence), Quennell (antiquarian), Gessop
(charms and salt), Hessel (tonics), Cray (weapons and armour). Prices in
`docs/content.md`.

## Progression and economy

- **Levels:** cap 15. Pacing targets: level 5 in about 1.5 hours,
  level 10 in about 5 hours, level 15 in about 12 hours.
- **Acts:** Act 1 in about 2 hours (Brinebarrow, Reedbarrow), Act 2 by
  about 6 hours (Houndbarrow, Ashbarrow), Act 3 by about
  10-12 hours (Twinbarrow, the Long Barrow and the Laying).
- **Pacing check (M7):** `tests/pacing.test.ts` and
  `tests/pacing-level5.test.ts` play a solo taker from the Lychgate on,
  through the main quests and barrow runs, with nothing given and nothing
  teleported (`tests/pacing.ts`). The bot is far quicker than a person,
  so it is held to the session above: a run starts 25 minutes after the
  last one, and it stops 45 s at each cist and seal-stone (25 s until
  #87, see the Ward and Wake check).
  Over four runs of each calling, level 5 came at 65-116 minutes with a
  median of 89 (8 of 12 inside 80-110; one quest hand-in or one death
  moves a run by a whole 25-minute cycle, so the test asks it of the
  median), and over two runs of each, level 10 at 4.2-4.8 hours. Before
  #87 the bot did not die; with the slower Wake it carries bigger hauls,
  and new takers sometimes bleed out under two or three Gnawing relics.
  With no pauses, before #87, it needed 26 minutes and 1.7 hours, so the
  targets hold only if people really play at about the session's pace: time them in the open playtest (#92).
  **These numbers come from bots and no players have tested them.** Level
  15 is not measured: the bot stops at Act 2.
- **Relic tiers and values:**

| Tier | Weight | Value | Cleanse rank | Fence pays | Cleanse fee | Net after cleansing | Net if commissioned |
|------|--------|-------|--------------|------------|-------------|---------------------|---------------------|
| 1 | 1 | 30-50 | 0 | 35% | 40% | 60% | 110% |
| 2 | 2 | 100-140 | 8 | 35% | 40% | 60% | 110% |
| 3 | 3 | 220-320 | 18 | 35% | 40% | 60% | 110% |
| Regalia | 3 | 400-450 | 18 | never (grasping) | 40% | 60% | 110% |
| Crown half | 4 | 600 | 28 | never (grasping) | 40% | 60% | 110% |

  Tallow also refuses the two grasping tier 3 relics (R13, R24).
  `tests/economy.test.ts` holds this table and the sinks below to the
  game's own numbers.

  This spread is the market: a taker who cannot cleanse a tier 2 relic
  gets 35% from the fence, a taker who can cleanse it makes 60%, so
  trades settle somewhere around 45-55% of value, and higher when the
  family is commissioned or the buyer wears the right charm.
- **Tier 2 market check (M4):** `tests/market-t2.test.ts` prices every
  non-grasping tier 2 relic on three market days from the game itself:
  Tallow pays 35% of value; a rank-8 taker who cleanses it and sells it
  clean nets 60%, or 110% when Quennell's patrons commission its
  family. Rank-5 takers then trade each relic to a rank-8 one, splitting
  that gap by a seeded haggle. Over 30 trades the average price is 55%
  of value (43-85%): 47% for relics not commissioned that day and 72%
  for commissioned ones. The plain spread lands where it should; the
  commission premium pulls the average up on days when tier 2 families
  are wanted.
- **Economy check (M7, #86):** `tests/market20.test.ts` runs the market
  with 20 takers for six market days. Five parties lift tier 2 relics
  from the cists of Houndbarrow and Ashbarrow; twelve takers below rank
  8 sell theirs to eight at rank 8 or more, who pay the rite, stand it
  out and sell to Quennell. Four runs of 138 trades, each with its own
  commissions, averaged 57%, 56%, 60.1% and 57% of value: 47-48% for
  relics not commissioned, 72-75% for commissioned ones. The target is
  40-60%, so **the fence rate (35%) and the fee (40%) stay**. The run at
  60.1% drew commissions on 43% of its relics, where a third is usual.
  **These numbers come from bots and no players have tested them.** The
  haggling is assumed: seller and buyer split the gap between Tallow's
  price and the clean net about evenly. The average leaves the target
  once sellers get more than 54-61% of that gap (64-69% of value
  if they get 70%), or if buyers take only the better-paying half of the
  relics (62-69%). A playtest should check first what share of value
  people really pay for commissioned relics, then whether buyers pass
  over the others. If prices run high, the commission bonus (50%) is
  what drives them, more than the fence rate or the fee.
- **Income targets:** a tier 1 run of 6-8 relics earns about 100 groats
  fenced or 200 cleansed; a tier 3 run of 5 relics earns about 450
  fenced or 800 cleansed. From the cists' loot odds and the rates above,
  7 tier 1 relics come to 96 fenced and 164 cleansed (210 with the usual
  third commissioned), and 5 tier 3 relics to 466 and 798 (1,020).
- **Wrath income check (M5):** `tests/wrath-income.test.ts` models one
  party run of each tier 3 barrow from the loot tables, item values and
  the Wake and rising rules: all 12 cists and 4 seals in the first 4
  minutes, every risen wight killed, the guardian at Risen, a 110 s king
  fight (the Laying simulation's), 60 s walks in and out; relics at 60%
  (cleansed), gear at 50%. Since #87 slowed the Wake, a Risen run (16.5
  min) earns about 5,000 groats, a Wrath run (27.8 min) about 9,900 in
  the Long Barrow and 9,500 in Twinbarrow: 1.13-1.14 times the Risen
  rate per hour, also if the king fight takes twice as long. (Before: 7.8
  and 12.8 min, 1.00-1.02 times. The model's groats an hour fell by about
  a third, because it waits longer once every cist is open.) Wrath must stay
  within 20% of Risen per hour, so neither run is the only one worth
  doing.
- **Sinks:** cleansing fees, charms (60-90), grave-salt (40), tonics (12
  and 35), focus draughts (15), gear (caps and boots 15, the coat and
  tier 2 120-150, tier 3 400-520), relics lost to Claimants and deaths.
- **Ward pacing:** a tier 1 haul (weight 6) drains 110 Ward in about 37
  minutes; a tier 2 haul (weight 10) in about 22; a tier 3 haul (weight
  15) in about 15. Heavy hauls must be sold, traded or cleansed fast.
- **Ward and Wake check (M7, #87):** `tests/ward-wake.test.ts` sends
  parties of one to five through all six barrows (`tests/ward-wake.ts`).
  They stop 45 s at each cist and seal-stone, turn for the mouth at
  Waking (three or more in tier 2 and 3: at Risen), when full or when
  everything is open, then cleanse what they may and hawk the rest for 10
  minutes. The targets are a median run of 10-15 minutes and a median
  under one Claimant an hour. With Wake +1 every 9 s and Whispering every
  15 s the median run was 5-6 minutes at any pace from 25 to 60 s a stop:
  the Wake ended the run, not the taker. **Wake now rises every 24 s and
  Whispering every 30 s**; lifting (+2) and seal-stones (+4) are
  unchanged. Over 18 runs the median is 11 minutes (7-16), with no
  Claimants. Holding relics for a buyer 20 or 30 minutes brought 4 of 34
  takers one Claimant each in about two hours, so Ward stays as it is.
  **These numbers come from bots and no players have tested them.** The
  pace decides them: at 25 s a stop the median is 8.5 minutes, because
  takers run out of cists or room. Solo takers on the main quests, who
  stop at five relics in tier 2, take about 8. A playtest should first
  time runs from mouth to mouth, then ask whether the first ten minutes
  inside still feel tense, then watch new takers with Gnawing relics.
- **Act 1 balance check (M2):** `tests/balance.test.ts` sends level 3
  pairs of every calling pairing (spade, bell, sling: six pairs) through
  Brinebarrow and Reedbarrow ten times each. Each pair moves room to room
  on floor 0, lifts a relic about every 20 s, fights with basic attacks,
  calling skills and tonics, and turns for the mouth at Waking. At least
  7 of 10 runs must get both out alive. In M2 every pair gets out of
  every run, usually with 40-80% health left at its lowest, so the
  rising caps and creature counts stay as they are.
- **Act 2 balance check (M4):** the same harness sends a level 8
  spade, bell and sling, three Strong Tonics each, through Houndbarrow
  and Ashbarrow ten times each, lifting a relic about every 15 s and
  turning for the mouth at Risen. At least 7 of 10 runs must get all
  three out alive. In M4 all 20 runs get out without a tonic, the
  lowest taker at 60-80% health; a level 8 pair (spade and sling) also
  gets out of all 20, down to 22-34% after two or three tonics. Tier 2
  is a three-taker barrow that a strong pair can still work, so hound
  speed, rising caps and king health stay as they are until playtests
  say otherwise.
- **The Laying balance check (M5):** `tests/laying-balance.test.ts`
  puts five level 14 takers (two Spades, a Bell, two Slings, in tier 3
  gear, five Strong Tonics each; the Bell and a Sling know the names)
  inside the Lid chamber door at Wrath, ten times. They fight whatever
  comes, Saelred first, and when he kneels the nearest named taker walks
  to the Lid and speaks. A taker who dies is out of the run. At least 6
  of 10 runs must end in a laying. At health x8 every run laid him in
  under two minutes, often in 25 s, without a death; at x30 (now) 9 of
  10 lay him in 1-4 minutes, with a death in about half the runs, 5-15
  tonics drunk and one or two kneels missed while the speaker walks to
  the Lid; one run wipes.

## Multiplayer

- **Parties:** up to 5, round-robin loot, full XP to members within 12
  tiles. Barrows are per party; a player without a party gets a copy of
  their own.
- **Trade:** the engine trade window (3 tiles, ready and confirm). Relics
  are the main goods. `/hawk` posts offers to global chat.
- **Cooperation in town:** anyone can fight anyone's Claimant, and the
  Reeve pays a bounty for it. The Saltwell has 4 circles, so cleansing
  is a short, friendly queue.
- **No PvP.** No player can damage another. A Claimant's combat rule
  stops it hitting bystanders, so helping is safe.
- **Griefing protections:** drops in barrows belong to the party; trades
  need both confirms; `/hawk` is rate-limited; Grasping relics cannot be
  dumped on the ground for others.
- **Logging out mid-barrow:** the player leaves the party (engine), the
  instance keeps running for 5 minutes after it empties. Logging back in
  inside 5 minutes returns them to the same instance; later, to a fresh
  copy at the mouth (engine behaviour). Ward does not drain offline.

## Maps

| Map | Floors | What it is | Instance policy | Connects to |
|-----|--------|------------|-----------------|-------------|
| Marrowby (`barrowtakers:marrowby`) | 0 | Market town: Market Cross, Drowned Lamb, Saltwell chapel, Quennell's, Gessop's, Cray's smithy, Reeve's Hall, the Lychgate yard (Brother Amis among the graves), Old Pell on the Cross | shared | Downs (east gate) |
| Saltmarsh Downs (`barrowtakers:downs`) | 0 | Open downland and salt marsh (`marsh`, move cost 1.5) with six barrow mouths; the chalk road forks at the Takers' Stone; adders on chalk patches off the east road; marsh-hounds in pairs in the open marsh (aggro 5, leash 12, fast). A mouth whose barrow is not built would say "This barrow is not open." (all six are built since M5). | shared | Marrowby, every barrow |
| Brinebarrow (`barrowtakers:brinebarrow`) | 0, -1 | Tier 1 barrow of the Salt-King | perParty | Downs |
| Reedbarrow (`barrowtakers:reedbarrow`) | 0, -1 | Tier 1 drowned barrow of the Reed Queen | perParty | Downs |
| Houndbarrow (`barrowtakers:houndbarrow`) | 0, -1 | Tier 2 kennel barrow of the Hound-Lord: the Long Run across floor 0 with barred pens either side (kennel bars block walking, not sight), kennels on -1, the Kennel Throne at the deepest point | perParty | Downs |
| Ashbarrow (`barrowtakers:ashbarrow`) | 0, -1 | Tier 2 burned barrow of Eadric Ashhand: the Burned Hall drifted with ash (move cost 1.25) on floor 0; on -1 Wenna's shrine (trigger `wenna_shrine`), the Hasket vault behind a seal-stone, and the Hearth Throne between two hearths | perParty | Downs |
| Twinbarrow (`barrowtakers:twinbarrow`) | 0, -1 | Tier 3 mirrored barrow of the Twin Kings: two wings, each the mirror of the other across the middle column, part at the Parting on floor 0 and meet again on -1 at the Meeting Court (the guardian's) and the Twin Thrones, a dais for each king; each wing has its own stairs and two vaults behind seal-stones (mirror-floor tiles, a seam of old floor down the middle) | perParty | Downs |
| The Long Barrow (`barrowtakers:long_barrow`) | 0, -1, -2 | Tier 3 barrow of Saelred the Unburied: a long narrow mound entered from its north end, each floor walked the whole length the other way. Floor 0 the processional way, lined with grave alcoves, a vault off each side; -1 the court (the Steward's floor, the guardian's spot) with two vaults off its north corners and the long road north; -2 the Lid chamber, Saelred's coffin on its dais with the Lid at its head and Wenna sitting beside it (trigger `lid_reached` at its door) | perParty | Downs |

Renders of the built maps are in `docs/maps/` (refreshed when a map
changes); the map scripts in `map-scripts/` build them.

Town and the Downs use the tileset `bt-tiles`; each barrow uses its own
copy with the same 32 tiles in the same order and its accent on the
barrow tiles (`bt-tiles-brine`, `-reed`, `-hound`, `-ash`, `-twin`,
`-long`), so a map script draws every barrow with the same tile numbers.
A barrow names its earthfall tile in its own tileset (`earthfallTile`).
Each barrow map also sets a dim `lighting` ambient in its accent
(lighting module); inside, the barrows module gives every taker a
lantern (radius 5, warm, a little flicker) and puts it out when they
leave. Town and the Downs have no `lighting` property and stay bright.
`tools/build-tiles.py` builds all seven sheets from the M6 art packs
(LPC and Dungeon Crawl tiles, recoloured; see `CREDITS.md`).

Every barrow has the same grammar so players learn it once: the mouth
and an entry hall on floor 0, side vaults behind seal-stones, graves in
every room (where wights rise), cists with relics, stairs down, a
guardian spot, and the throne room at the deepest point. The earthfall
tiles are a 3-tile-wide band across the passage between the entry hall
and the rest of the barrow.

## Modules

Engine modules on: stats, flags, inventory, combat, npc, chat, quests,
shops, dialogue, skills, trade, parties, instances (from kit-rpg), plus
particles, audio and lighting. Off: guilds, pvp, building (turned off in
the kit's overrides) and weather (not added). **Lighting is on (decided
in M6, #82):** barrows are dark and each taker carries a lantern there;
the trial showed curse auras stay clear because every carrier stands in
their own light (`docs/shots/m6-lighting.png`). Game-local modules:
`callings`, `curses`, `barrows`, `tips`. Config is in `docs/engine-notes.md`.

## UI and controls

- Engine panels: bag (I), equipment (C), skill book (K), hotbar 1-9,
  chat, quest log and tracker, shop window, trade window (T), party
  frames.
- Game widgets: **Ward bar** under the health bar (pulses at 30 or
  less, and says "hunted" while a Claimant is after you); **Wake bar** at
  the top centre inside barrows, with the stage name and its colour
  (lightened to read, also as the bar's edge); **curse icons** come from the engine's status
  icons, one per family with its stack count and no countdown (a curse
  lasts as long as its relic is carried); **the hunt**: while a
  Claimant is after you, the screen's edges pulse dark red (the Ward
  event carries `claimed`), the Claimant trails violet-grey smoke and
  its arrival plays a stinger to its carrier.
- **Cleansing panel**, opened from Hessel's dialogue: each cursed relic
  in the bag with its family icon, fee, time and rank needed (chosen by
  clicking the row); then a
  countdown while the rite runs. Opening it puts the keyboard there: Tab
  to a relic, Space to choose it, Escape to close.
- **Item tooltips** for relics show family icon, one-line effect (in
  the family colour), the relic's own lines, king, weight, cleanse rank
  and value; a cleansed relic shows the name it whispered instead of an
  effect. The card is built from the item's tags and description
  (`relicCard` in `modules/curses/relics.ts`), so relic text keeps the
  form "From the barrow of <king>. <Family>: <effect>. Weight <n>."
- **First-run tips** (`tips` module, #90): until a taker has done First
  Lift, a small card explains each new thing once a visit: the keys and
  the way to Old Pell on arriving with no calling; the Wake bar, and how
  to fight and lift, on entering a barrow; the curse icon (with that relic's effect) and then
  the Ward bar on the first cursed relic. The card sits under what it
  explains, which gets a gold ring, and goes at "Got it" or after 30 s
  (the welcome at the first talk). Nothing is saved.
- **Look:** every window is dark parchment in an iron frame with rivets
  at the corners, a small-caps iron title bar, bone text, salt-white
  highlights and gold for prices; slots are iron-rimmed. The theme is
  one stylesheet in `modules/curses/theme.ts`.
- **Comfort:** text in bars and windows is at least 12 px with a contrast
  of about 4.5 or more; no signal rests on colour alone, a taker's own
  or another taker's curses included (their icons, #237); what has the
  keyboard gets a salt-white ring; nothing flashes faster than once a
  second or shakes the screen, and the two pulses hold still for players
  whose system asks for reduced motion. Names and health bars in the dark
  parts of a barrow still fall short (engine-notes.md, Engine gaps).
- Commands: `/hawk <slot> <price>`, `/commissions` (prints today's two
  families and time left), `/curses:help` (how to sell to other takers).

## Out of scope

- Player stalls, auction house, mail or offline trade (the market is
  face-to-face on purpose; see the README's note on Gloam Market).
- PvP, guilds, building, crafting.
- Weather and a day/night cycle (town and the Downs are always lit).
- Random affixes or per-item state: two copies of a relic are always
  identical (the engine has no per-item data).
- Mobile, touch and gamepad.

## Open questions

- Is 35% / 40% the right fence-to-cleansing spread once real players
  trade? With 20 bots it is (Economy check, #86); the open playtest (#92)
  should compare the prices people agree on.
- Does Wightsworn make Spade players hoard Wightsworn relics so much
  that the curse stops feeling like a curse? Watch in M3 playtests.
