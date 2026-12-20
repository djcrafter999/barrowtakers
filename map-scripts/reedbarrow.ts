import type { MapBuilder, MapEditor } from '@flagstone-engine/schema';

/**
 * Builds Reedbarrow, the drowned barrow of Aelfrun the Reed Queen
 * (docs/content.md, Maps; docs/design.md, Maps: the barrow grammar).
 *
 * Floor 0: the mouth (south) and entry hall; the passage north with the
 * earthfall band across it; the great hall with a reed-pool; the west and
 * east wings; two side vaults behind seal-stones; the north vault with the
 * stairs down.
 * Floor -1 (half-flooded: `water` tiles, move cost 2): the landing; the
 * flooded west gallery with Pell's mark (trigger `pell_mark`); the east
 * vault behind the third seal-stone; the guardian's hall; the Reed Bower
 * (trigger `throne_reedbarrow` at its door).
 * 16 graves, 10 cists, 3 seal-stones; mound rats and reed drowners at
 * Sleeping.
 *
 * Rebuild: rm -r content/maps/reedbarrow && npx flagstone map script map-scripts/reedbarrow.ts
 */

const T = (i: number) => `bt-tiles-reed/${i}`;
const WALL = T(8);
const FLOOR = T(9);
const GRAVE = T(10);
const MOUTH = T(12);
const DAIS = T(17);
const DOWN = T(21);
const UP = T(22);
const SHALLOWS = T(24);

type Spot = { x: number; y: number; floor: number };
const at = (x: number, y: number, floor = 0): Spot => ({ x, y, floor });

/** The mouth: its portal leads back to the Downs; arrivals stand just inside. */
export const MOUTH_TILE = at(24, 46);
export const ENTRY = at(24, 43);
/** The earthfall band across the passage north of the entry hall (R35). */
export const EARTHFALL = [at(23, 35), at(24, 35), at(25, 35)];
export const GUARDIAN_SPOT = at(24, 18, -1);
export const THRONE_SPOT = at(24, 38, -1);
/** Pell's mark: where Old Pell turned back, in the flooded west gallery (q_pells_last_run). */
export const PELL_MARK = at(4, 17, -1);
/** The door of the Reed Bower. */
export const BOWER_DOOR = at(24, 30, -1);
export const GRAVES: Spot[] = [
  // floor 0: entry hall, great hall, wings, north vault
  at(20, 40), at(28, 40),
  at(14, 22), at(34, 22), at(14, 30), at(34, 30),
  at(4, 24), at(8, 29),
  at(44, 24), at(40, 29),
  at(19, 4), at(29, 4),
  // floor -1: west gallery, guardian hall (two), the Bower
  at(6, 6, -1), at(14, 14, -1), at(34, 24, -1), at(18, 42, -1),
];
/** Cist spots, one cist each. */
export const CISTS: Spot[] = [
  at(3, 23), at(45, 23), at(19, 43),
  at(3, 5), at(10, 12),
  at(45, 5), at(37, 12),
  at(3, 3, -1), at(44, 3, -1), at(30, 43, -1),
];
/** Seal-stones stand in the one-tile doorways of the side vaults. */
export const SEALS: Spot[] = [at(7, 15), at(41, 15), at(37, 8, -1)];

const hall = (m: MapEditor, x: number, y: number, w: number, h: number, floor: number, tile = FLOOR) =>
  m.rect(x, y, w, h, tile, { floor });

export default (b: MapBuilder): string => {
  const m = b.newMap('reedbarrow', {
    width: 48,
    height: 48,
    floors: [0, -1],
    tilesets: ['barrowtakers:bt-tiles-reed'],
    layers: [{ id: 'ground', pass: 'ground' }],
  });
  m.fill(WALL, { floor: 0 }).fill(WALL, { floor: -1 });

  // ---- Floor 0 ----
  hall(m, 23, 45, 3, 2, 0); // the mouth's throat
  m.set(MOUTH_TILE.x, MOUTH_TILE.y, MOUTH);
  hall(m, 18, 38, 13, 7, 0); // entry hall
  hall(m, 23, 33, 3, 5, 0); // the passage, earthfall band at y 35
  hall(m, 12, 20, 25, 13, 0); // great hall
  hall(m, 20, 26, 9, 4, 0, SHALLOWS); //   its reed-pool
  hall(m, 2, 22, 9, 9, 0); // west wing
  hall(m, 11, 26, 1, 1, 0);
  hall(m, 38, 22, 9, 9, 0); // east wing
  hall(m, 37, 26, 1, 1, 0);
  hall(m, 2, 4, 10, 10, 0); // north-west vault
  hall(m, 7, 14, 1, 8, 0); //   its door (seal-stone at y 15)
  hall(m, 36, 4, 10, 10, 0); // north-east vault
  hall(m, 41, 14, 1, 8, 0); //   its door (seal-stone at y 15)
  hall(m, 17, 3, 14, 9, 0); // north vault
  hall(m, 24, 12, 1, 8, 0);
  m.set(24, 5, DOWN, { floor: 0 });
  m.place({ id: 'stairs_down', type: 'stairs', x: 24, y: 5, floor: 0, props: { to: { floor: -1, x: 24, y: 6 } } });

  // ---- Floor -1: the drowned half ----
  hall(m, 18, 2, 13, 7, -1); // landing
  m.set(24, 5, UP, { floor: -1 });
  m.place({ id: 'stairs_up', type: 'stairs', x: 24, y: 5, floor: -1, props: { to: { floor: 0, x: 24, y: 6 } } });
  hall(m, 2, 2, 10, 18, -1); // west gallery
  hall(m, 2, 10, 10, 10, -1, SHALLOWS); //   flooded to the knee
  hall(m, 12, 4, 6, 1, -1);
  hall(m, 12, 16, 1, 1, -1, SHALLOWS);
  hall(m, 38, 2, 8, 12, -1); // east vault (behind the third seal-stone)
  hall(m, 31, 8, 7, 1, -1); //   the way to it, sealed at x 37
  hall(m, 13, 12, 24, 14, -1, SHALLOWS); // guardian's hall, ankle-deep
  hall(m, 16, 15, 17, 8, -1); //   its dry middle
  hall(m, 24, 9, 1, 3, -1);
  hall(m, 24, 26, 1, 5, -1); // the way to the Bower
  hall(m, 14, 31, 21, 14, -1, SHALLOWS); // the Reed Bower
  hall(m, 18, 34, 13, 8, -1);
  m.rect(22, 36, 5, 3, DAIS, { floor: -1 });

  for (const g of GRAVES) {
    m.set(g.x, g.y, GRAVE, { floor: g.floor });
    m.place({ id: `grave_${g.floor === 0 ? '' : 'b'}${g.x}_${g.y}`, type: 'grave', x: g.x, y: g.y, floor: g.floor });
  }

  // Spawners never refill inside one instance (a run is far shorter than a day): what is broken stays broken.
  // ENGINE-GAP: https://github.com/djcrafter999/flagstone-engine/issues/26. Remove when the engine can make a spawner that never refills.
  const NEVER = 86_400_000;
  CISTS.forEach((c, i) =>
    m.place({ id: `cist_${i + 1}`, type: 'npc_spawner', x: c.x, y: c.y, floor: c.floor, props: { npc: 'barrowtakers:cist_reed', respawnMs: NEVER } }),
  );
  SEALS.forEach((c, i) =>
    m.place({ id: `seal_${i + 1}`, type: 'npc_spawner', x: c.x, y: c.y, floor: c.floor, props: { npc: 'barrowtakers:seal_stone', respawnMs: NEVER } }),
  );

  // The barrow at Sleeping: rats in the dry halls, drowners in the water.
  const SLEEPING: [string, string, Spot, number][] = [
    ['rats_entry', 'mound_rat', at(24, 41), 2],
    ['rats_hall', 'mound_rat', at(16, 24), 2],
    ['rats_landing', 'mound_rat', at(22, 4, -1), 2],
    ['drowners_pool', 'reed_drowner', at(24, 28), 1],
    ['drowner_west', 'reed_drowner', at(6, 27), 1],
    ['drowner_east', 'reed_drowner', at(42, 27), 1],
    ['drowners_gallery', 'reed_drowner', at(6, 14, -1), 2],
    ['drowners_guardian_hall', 'reed_drowner', at(15, 22, -1), 2],
    ['drowner_bower', 'reed_drowner', at(30, 40, -1), 1],
  ];
  for (const [id, npc, c, count] of SLEEPING)
    m.place({ id, type: 'npc_spawner', x: c.x, y: c.y, floor: c.floor, props: { npc: `barrowtakers:${npc}`, count, radius: 2, respawnMs: NEVER } });

  m.place({ id: 'pell_mark', type: 'trigger', x: PELL_MARK.x, y: PELL_MARK.y, floor: PELL_MARK.floor, props: { onEnter: 'barrowtakers:reached' } });
  m.place({ id: 'throne_reedbarrow', type: 'trigger', x: BOWER_DOOR.x, y: BOWER_DOOR.y, floor: BOWER_DOOR.floor, props: { onEnter: 'barrowtakers:reached' } });
  m.place({
    id: 'mouth',
    type: 'portal',
    x: MOUTH_TILE.x,
    y: MOUTH_TILE.y,
    // Two tiles out on the causeway, off the mouth.
    props: { to: { map: 'barrowtakers:downs', x: 32, y: 70 } },
  });
  m.place({ id: 'entry', type: 'spawn_point', x: ENTRY.x, y: ENTRY.y });

  m.props({
    instancePolicy: 'perParty',
    properties: {
      lighting: { ambient: '#383f36' },
      music: 'barrowtakers:music_barrow_b',
      barrow: {
        tier: 1,
        king: 'barrowtakers:aelfrun_risen',
        guardian: 'barrowtakers:reed_guardian',
        guardianSpot: GUARDIAN_SPOT,
        throneSpot: THRONE_SPOT,
        entry: ENTRY,
        wight: 'barrowtakers:reed_drowner',
        earthfallTile: 'barrowtakers:bt-tiles-reed/11',
        earthfall: EARTHFALL,
      },
    },
  });
  return 'Built Reedbarrow.';
};
