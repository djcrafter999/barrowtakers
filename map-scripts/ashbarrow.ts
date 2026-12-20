import type { MapBuilder, MapEditor } from '@flagstone-engine/schema';

/**
 * Builds Ashbarrow, the burned barrow of Eadric Ashhand
 * (docs/content.md, Maps; docs/design.md, Maps: the barrow grammar).
 *
 * Floor 0: the mouth (south) and entry hall; the passage north with the
 * earthfall band across it; the Burned Hall, wide and charred, drifted
 * with ash (tag `ash`, move cost 1.25) between its pillars; two side
 * vaults behind seal-stones off its north wall; the north room with the
 * stairs down.
 * Floor -1: the landing; the guardian's hall, ash-deep; Wenna's shrine in
 * the west (trigger `wenna_shrine` before her altar) with a vault behind
 * the third seal-stone south of it; the Hasket vault in the east, sealed
 * by the fourth (the Hasket ledger lies there); the Hearth Throne room at
 * the deepest point, its dais between two hearths (trigger
 * `throne_ashbarrow` at its door).
 * 18 graves, 11 cists, 4 seal-stones; ash moths and ash husks at Sleeping.
 *
 * Rebuild: rm -r content/maps/ashbarrow && npx flagstone map script map-scripts/ashbarrow.ts
 */

const T = (i: number) => `bt-tiles-ash/${i}`;
const WALL = T(8);
const GRAVE = T(10);
const MOUTH = T(12);
const DAIS = T(17);
const DOWN = T(21);
const UP = T(22);
const ASH = T(27);
const CHARRED = T(28);
const HEARTH = T(29);

type Spot = { x: number; y: number; floor: number };
const at = (x: number, y: number, floor = 0): Spot => ({ x, y, floor });

/** The mouth: its portal leads back to the Downs; arrivals stand just inside. */
export const MOUTH_TILE = at(28, 46);
export const ENTRY = at(28, 43);
/** The earthfall band across the passage north of the entry hall (R35). */
export const EARTHFALL = [at(27, 34), at(28, 34), at(29, 34)];
export const GUARDIAN_SPOT = at(28, 19, -1);
export const THRONE_SPOT = at(28, 39, -1);
/** The door of the Hearth Throne room. */
export const THRONE_DOOR = at(28, 29, -1);
/** Wenna's shrine: the trigger before her altar, and where she appears when a taker first reaches it. */
export const SHRINE = at(6, 20, -1);
export const WENNA_SPOT = at(6, 17, -1);
/** The seal-stone in the doorway of the Hasket vault, and the vault itself (the ledger, #55). */
export const HASKET_SEAL = at(44, 19, -1);
export const HASKET_VAULT = { x: 45, y: 14, w: 9, h: 11, floor: -1 };
/** The cist in the Hearth Throne room (Wenna's comb, #55). */
export const HEARTH_CIST = at(38, 33, -1);
export const GRAVES: Spot[] = [
  // floor 0: entry hall, the Burned Hall, north room
  at(23, 40), at(33, 40),
  at(10, 16), at(45, 16), at(10, 28), at(45, 28), at(20, 22), at(36, 22),
  at(23, 4), at(33, 4),
  // floor -1: guardian's hall, shrine room, the south-west vault, the throne room
  at(16, 16, -1), at(40, 22, -1), at(24, 23, -1), at(10, 25, -1), at(4, 42, -1),
  at(17, 44, -1), at(39, 44, -1), at(17, 32, -1),
];
/** Cist spots, one cist each; the last is the Hearth Throne room's. */
export const CISTS: Spot[] = [
  at(3, 3), at(10, 9), at(52, 3), at(45, 9), at(5, 22), at(50, 22), at(34, 43),
  at(3, 33, -1), at(11, 43, -1), at(52, 23, -1), HEARTH_CIST,
];
/** Seal-stones stand in the one-tile doorways of the vaults; the last seals the Hasket vault. */
export const SEALS: Spot[] = [at(6, 12), at(49, 12), at(7, 29, -1), HASKET_SEAL];

const hall = (m: MapEditor, x: number, y: number, w: number, h: number, floor: number, tile = CHARRED) =>
  m.rect(x, y, w, h, tile, { floor });

export default (b: MapBuilder): string => {
  const m = b.newMap('ashbarrow', {
    width: 56,
    height: 48,
    floors: [0, -1],
    tilesets: ['barrowtakers:bt-tiles-ash'],
    layers: [{ id: 'ground', pass: 'ground' }],
  });
  m.fill(WALL, { floor: 0 }).fill(WALL, { floor: -1 });

  // ---- Floor 0 ----
  hall(m, 27, 45, 3, 2, 0); // the mouth's throat
  m.set(MOUTH_TILE.x, MOUTH_TILE.y, MOUTH);
  hall(m, 21, 38, 15, 7, 0); // entry hall
  hall(m, 27, 31, 3, 7, 0); // the passage, earthfall band at y 34
  hall(m, 4, 14, 48, 17, 0); // the Burned Hall
  m.scatter(ASH, { count: 260, seed: 17, onTile: CHARRED, area: { x: 4, y: 14, w: 48, h: 17 } });
  m.rect(18, 19, 20, 7, ASH); //   ash drifted deep in its middle
  for (const [px, py] of [[14, 18], [14, 25], [40, 18], [40, 25]] as const) m.rect(px, py, 2, 2, WALL); // its pillars
  hall(m, 2, 2, 10, 9, 0); // north-west vault
  hall(m, 6, 11, 1, 3, 0); //   its door (seal-stone at y 12)
  hall(m, 44, 2, 10, 9, 0); // north-east vault
  hall(m, 49, 11, 1, 3, 0); //   its door (seal-stone at y 12)
  hall(m, 22, 2, 13, 9, 0); // north room
  hall(m, 27, 11, 3, 3, 0);
  m.set(28, 5, DOWN, { floor: 0 });
  m.place({ id: 'stairs_down', type: 'stairs', x: 28, y: 5, floor: 0, props: { to: { floor: -1, x: 28, y: 6 } } });

  // ---- Floor -1: the hearths below ----
  hall(m, 22, 2, 13, 7, -1); // landing
  m.set(28, 5, UP, { floor: -1 });
  m.place({ id: 'stairs_up', type: 'stairs', x: 28, y: 5, floor: -1, props: { to: { floor: 0, x: 28, y: 6 } } });
  hall(m, 27, 9, 3, 5, -1);
  hall(m, 14, 14, 29, 11, -1, ASH); // the guardian's hall, ash-deep
  hall(m, 20, 17, 17, 5, -1); //   its swept middle
  hall(m, 2, 14, 11, 13, -1); // Wenna's shrine
  hall(m, 13, 19, 1, 1, -1);
  m.rect(4, 15, 5, 2, DAIS, { floor: -1 }); //   her altar
  hall(m, 7, 27, 1, 5, -1); //   the way south to the vault behind it (seal-stone at y 29)
  hall(m, 2, 32, 11, 13, -1); // south-west vault
  hall(m, 43, 19, 2, 1, -1); // the Hasket vault's door (seal-stone at x 44)
  hall(m, HASKET_VAULT.x, HASKET_VAULT.y, HASKET_VAULT.w, HASKET_VAULT.h, -1); // the Hasket vault
  hall(m, 27, 25, 3, 6, -1); // the way to the throne
  hall(m, 15, 31, 27, 15, -1); // the Hearth Throne room
  m.scatter(ASH, { count: 60, seed: 23, onTile: CHARRED, area: { x: 15, y: 31, w: 27, h: 15 }, floor: -1 });
  m.rect(25, 38, 7, 3, DAIS, { floor: -1 });
  m.set(22, 39, HEARTH, { floor: -1 });
  m.set(34, 39, HEARTH, { floor: -1 });

  for (const g of GRAVES) {
    m.set(g.x, g.y, GRAVE, { floor: g.floor });
    m.place({ id: `grave_${g.floor === 0 ? '' : 'b'}${g.x}_${g.y}`, type: 'grave', x: g.x, y: g.y, floor: g.floor });
  }

  // Spawners never refill inside one instance (a run is far shorter than a day): what is broken stays broken.
  // ENGINE-GAP: https://github.com/djcrafter999/flagstone-engine/issues/26. Remove when the engine can make a spawner that never refills.
  const NEVER = 86_400_000;
  // The throne room's cist holds Wenna's comb for whoever seeks it, and the Hasket vault's seal the ledger (scripts/quest-drop.ts).
  CISTS.forEach((c, i) =>
    m.place({ id: `cist_${i + 1}`, type: 'npc_spawner', x: c.x, y: c.y, floor: c.floor, props: { npc: c === HEARTH_CIST ? 'barrowtakers:cist_hearth' : 'barrowtakers:cist_ash', respawnMs: NEVER } }),
  );
  SEALS.forEach((c, i) =>
    m.place({ id: `seal_${i + 1}`, type: 'npc_spawner', x: c.x, y: c.y, floor: c.floor, props: { npc: c === HASKET_SEAL ? 'barrowtakers:hasket_seal' : 'barrowtakers:seal_stone', respawnMs: NEVER } }),
  );

  // The barrow at Sleeping: moths in the ash of the Burned Hall, husks standing where they burned.
  const SLEEPING: [string, string, Spot, number][] = [
    ['moths_hall_west', 'ash_moth', at(12, 21), 2],
    ['moths_hall_east', 'ash_moth', at(44, 21), 2],
    ['husks_hall', 'ash_husk', at(28, 17), 2],
    ['husk_hall_south', 'ash_husk', at(22, 28), 1],
    ['husk_north', 'ash_husk', at(28, 8), 1],
    ['moths_guardian_hall', 'ash_moth', at(36, 16, -1), 2],
    ['husks_guardian_hall', 'ash_husk', at(18, 22, -1), 2],
    ['husk_sw_vault', 'ash_husk', at(7, 38, -1), 1],
    ['husks_throne', 'ash_husk', at(20, 42, -1), 2],
  ];
  for (const [id, npc, c, count] of SLEEPING)
    m.place({ id, type: 'npc_spawner', x: c.x, y: c.y, floor: c.floor, props: { npc: `barrowtakers:${npc}`, count, radius: 2, respawnMs: NEVER } });

  // Wenna appears on her altar when a taker first steps before it (scripts/wenna.ts).
  m.place({ id: 'wenna_shrine', type: 'trigger', x: SHRINE.x, y: SHRINE.y, floor: SHRINE.floor, props: { onEnter: 'barrowtakers:wenna_shrine' } });
  m.place({ id: 'throne_ashbarrow', type: 'trigger', x: THRONE_DOOR.x, y: THRONE_DOOR.y, floor: THRONE_DOOR.floor, props: { onEnter: 'barrowtakers:reached' } });
  m.place({
    id: 'mouth',
    type: 'portal',
    x: MOUTH_TILE.x,
    y: MOUTH_TILE.y,
    // Two tiles out on the road, off the mouth.
    props: { to: { map: 'barrowtakers:downs', x: 100, y: 47 } },
  });
  m.place({ id: 'entry', type: 'spawn_point', x: ENTRY.x, y: ENTRY.y });

  m.props({
    instancePolicy: 'perParty',
    properties: {
      lighting: { ambient: '#46302a' },
      music: 'barrowtakers:music_barrow_b',
      barrow: {
        tier: 2,
        king: 'barrowtakers:eadric_risen',
        guardian: 'barrowtakers:hearth_guardian',
        guardianSpot: GUARDIAN_SPOT,
        throneSpot: THRONE_SPOT,
        entry: ENTRY,
        wight: 'barrowtakers:ash_husk',
        earthfallTile: 'barrowtakers:bt-tiles-ash/11',
        earthfall: EARTHFALL,
      },
    },
  });
  return 'Built Ashbarrow.';
};
