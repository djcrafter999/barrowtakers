import type { MapBuilder, MapEditor } from '@flagstone-engine/schema';

/**
 * Builds Brinebarrow, the Salt-King's barrow (docs/content.md, Maps;
 * docs/design.md, Maps: the barrow grammar).
 *
 * Floor 0: the mouth (south) and entry hall; a 3-wide passage north with
 * the earthfall band across it; the great hall; the west and east wings;
 * two side vaults (north-west, north-east) behind seal-stones; the north
 * vault with the stairs down.
 * Floor -1: the landing under the stairs; the west gallery; the east
 * gallery's sealed vault; the guardian's hall; the Salt Throne (south).
 * 14 graves, 9 cists, 3 seal-stones.
 *
 * Rebuild: rm -r content/maps/brinebarrow && npx flagstone map script map-scripts/brinebarrow.ts
 */

const T = (i: number) => `bt-tiles-brine/${i}`;
const WALL = T(8);
const FLOOR = T(9);
const GRAVE = T(10);
const MOUTH = T(12);
const SEA = T(16);
const DAIS = T(17);
const DOWN = T(21);
const UP = T(22);

type Spot = { x: number; y: number; floor: number };
const at = (x: number, y: number, floor = 0): Spot => ({ x, y, floor });

/** The mouth: its portal leads back to the Downs; arrivals stand just inside. */
export const MOUTH_TILE = at(24, 38);
export const ENTRY = at(24, 36);
/** The earthfall band across the passage north of the entry hall (R35). */
export const EARTHFALL = [at(23, 27), at(24, 27), at(25, 27)];
export const GUARDIAN_SPOT = at(24, 20, -1);
export const THRONE_SPOT = at(24, 33, -1);
export const GRAVES: Spot[] = [
  // floor 0: entry hall, great hall, wings, vaults, north vault
  at(20, 32), at(28, 32),
  at(17, 16), at(31, 22),
  at(4, 16), at(10, 22),
  at(38, 22), at(44, 16),
  at(4, 4), at(44, 4), at(21, 4),
  // floor -1: west gallery, guardian hall (two), throne room
  at(5, 10, -1), at(28, 17, -1), at(20, 35, -1),
];
/** Cist spots, one cist each. */
export const CISTS: Spot[] = [
  at(3, 22), at(45, 22), at(20, 23),
  at(3, 3), at(10, 9),
  at(45, 3), at(38, 9),
  at(3, 4, -1), at(44, 9, -1),
];
/** Seal-stones stand in the one-tile doorways of the side vaults. */
export const SEALS: Spot[] = [at(7, 13), at(41, 13), at(39, 9, -1)];

const hall = (m: MapEditor, x: number, y: number, w: number, h: number, floor: number, tile = FLOOR) =>
  m.rect(x, y, w, h, tile, { floor });

export default (b: MapBuilder): string => {
  const m = b.newMap('brinebarrow', {
    width: 48,
    height: 40,
    floors: [0, -1],
    tilesets: ['barrowtakers:bt-tiles-brine'],
    layers: [{ id: 'ground', pass: 'ground' }],
  });
  m.fill(WALL, { floor: 0 }).fill(WALL, { floor: -1 });

  // ---- Floor 0 ----
  hall(m, 23, 37, 3, 1, 0); // the mouth's throat
  m.set(MOUTH_TILE.x, MOUTH_TILE.y, MOUTH);
  hall(m, 18, 30, 13, 7, 0); // entry hall
  hall(m, 23, 25, 3, 5, 0); // the passage, earthfall band at y 27
  hall(m, 14, 14, 21, 11, 0, SEA); // great hall
  hall(m, 2, 15, 11, 9, 0); // west wing
  hall(m, 12, 19, 2, 1, 0);
  hall(m, 36, 15, 11, 9, 0); // east wing
  hall(m, 35, 19, 1, 1, 0);
  hall(m, 2, 2, 11, 10, 0); // north-west vault
  hall(m, 7, 12, 1, 3, 0); //   its door (seal-stone at y 13)
  hall(m, 36, 2, 11, 10, 0); // north-east vault
  hall(m, 41, 12, 1, 3, 0); //   its door (seal-stone at y 13)
  hall(m, 18, 2, 13, 9, 0); // north vault
  hall(m, 24, 11, 1, 3, 0);
  m.set(24, 4, DOWN, { floor: 0 });
  m.place({ id: 'stairs_down', type: 'stairs', x: 24, y: 4, floor: 0, props: { to: { floor: -1, x: 24, y: 5 } } });

  // ---- Floor -1 ----
  hall(m, 19, 2, 11, 7, -1); // landing
  m.set(24, 4, UP, { floor: -1 });
  m.place({ id: 'stairs_up', type: 'stairs', x: 24, y: 4, floor: -1, props: { to: { floor: 0, x: 24, y: 5 } } });
  hall(m, 2, 2, 12, 14, -1); // west gallery
  hall(m, 14, 5, 5, 1, -1);
  hall(m, 40, 2, 6, 13, -1); // east vault (behind the third seal-stone)
  hall(m, 24, 9, 16, 1, -1); //   the way to it, sealed at x 39
  hall(m, 24, 9, 1, 5, -1);
  hall(m, 14, 14, 21, 12, -1, SEA); // guardian's hall
  hall(m, 24, 26, 1, 3, -1);
  hall(m, 16, 29, 17, 9, -1); // the Salt Throne room
  m.rect(22, 32, 5, 3, DAIS, { floor: -1 });

  for (const g of GRAVES) {
    m.set(g.x, g.y, GRAVE, { floor: g.floor });
    m.place({ id: `grave_${g.floor === 0 ? '' : 'b'}${g.x}_${g.y}`, type: 'grave', x: g.x, y: g.y, floor: g.floor });
  }

  // Spawners never refill inside one instance (a run is far shorter than a day): what is broken stays broken.
  // ENGINE-GAP: https://github.com/djcrafter999/flagstone-engine/issues/26. Remove when the engine can make a spawner that never refills.
  const NEVER = 86_400_000;
  CISTS.forEach((c, i) =>
    m.place({ id: `cist_${i + 1}`, type: 'npc_spawner', x: c.x, y: c.y, floor: c.floor, props: { npc: 'barrowtakers:cist_brine', respawnMs: NEVER } }),
  );
  SEALS.forEach((c, i) =>
    m.place({ id: `seal_${i + 1}`, type: 'npc_spawner', x: c.x, y: c.y, floor: c.floor, props: { npc: 'barrowtakers:seal_stone', respawnMs: NEVER } }),
  );
  // The barrow at Sleeping: crabs in the halls, a few wights already about.
  const SLEEPING: [string, string, Spot, number][] = [
    ['crabs_entry', 'shore_crab', at(24, 33), 2],
    ['crabs_hall', 'shore_crab', at(20, 18), 2],
    ['crabs_gallery', 'shore_crab', at(8, 8, -1), 2],
    // One wight in the great hall, not a pair: this is a newcomer's first fight, beside the first cist (issue 231).
    ['wight_hall', 'brine_wight', at(28, 18), 1],
    ['wight_stairs', 'brine_wight', at(24, 7), 1],
    ['wight_west', 'brine_wight', at(6, 19), 1],
    ['wight_east', 'brine_wight', at(42, 19), 1],
    ['wights_guardian_hall', 'brine_wight', at(20, 21, -1), 2],
    ['wight_throne', 'brine_wight', at(28, 34, -1), 1],
  ];
  for (const [id, npc, c, count] of SLEEPING)
    m.place({ id, type: 'npc_spawner', x: c.x, y: c.y, floor: c.floor, props: { npc: `barrowtakers:${npc}`, count, radius: 2, respawnMs: NEVER } });

  m.place({
    id: 'mouth',
    type: 'portal',
    x: MOUTH_TILE.x,
    y: MOUTH_TILE.y,
    // Two tiles out: a crowd spilling from the arrival tile goes north first, and must not stand on the mouth.
    props: { to: { map: 'barrowtakers:downs', x: 40, y: 32 } },
  });
  m.place({ id: 'entry', type: 'spawn_point', x: ENTRY.x, y: ENTRY.y });

  m.props({
    instancePolicy: 'perParty',
    properties: {
      lighting: { ambient: '#3a3e4a' },
      music: 'barrowtakers:music_barrow_a',
      barrow: {
        tier: 1,
        king: 'barrowtakers:hrothmund_risen',
        guardian: 'barrowtakers:salt_guardian',
        guardianSpot: GUARDIAN_SPOT,
        throneSpot: THRONE_SPOT,
        entry: ENTRY,
        wight: 'barrowtakers:brine_wight',
        earthfallTile: 'barrowtakers:bt-tiles-brine/11',
        earthfall: EARTHFALL,
      },
    },
  });
  return 'Built Brinebarrow.';
};
