import type { MapBuilder, MapEditor } from '@flagstone-engine/schema';

/**
 * Builds Houndbarrow, the kennel barrow of Cyneward the Hound-Lord
 * (docs/content.md, Maps; docs/design.md, Maps: the barrow grammar).
 *
 * Floor 0: the mouth (south) and entry hall; the passage north with the
 * earthfall band across it; the Long Run, a kennel run across the whole
 * barrow, with barred pens on both sides (kennel bars block walking, not
 * sight); two side vaults behind seal-stones off the far pens; the north
 * hall with the stairs down.
 * Floor -1: the landing; the Hound Walk down to the guardian's hall; the
 * west and east kennels with their pens; the east vault and the west vault
 * behind the third and fourth seal-stones; the Kennel Throne room at the
 * deepest point (trigger `throne_houndbarrow` at its door).
 * 18 graves, 11 cists, 4 seal-stones; hounds in the pens and hound-wights
 * on the runs at Sleeping.
 *
 * Rebuild: rm -r content/maps/houndbarrow && npx flagstone map script map-scripts/houndbarrow.ts
 */

const T = (i: number) => `bt-tiles-hound/${i}`;
const WALL = T(8);
const FLOOR = T(9);
const GRAVE = T(10);
const MOUTH = T(12);
const DAIS = T(17);
const DOWN = T(21);
const UP = T(22);
const BARS = T(25);
const STRAW = T(26);

type Spot = { x: number; y: number; floor: number };
const at = (x: number, y: number, floor = 0): Spot => ({ x, y, floor });

/** The mouth: its portal leads back to the Downs; arrivals stand just inside. */
export const MOUTH_TILE = at(28, 46);
export const ENTRY = at(28, 43);
/** The earthfall band across the passage north of the entry hall (R35). */
export const EARTHFALL = [at(27, 34), at(28, 34), at(29, 34)];
export const GUARDIAN_SPOT = at(28, 22, -1);
export const THRONE_SPOT = at(28, 40, -1);
/** The door of the Kennel Throne room. */
export const THRONE_DOOR = at(28, 31, -1);
export const GRAVES: Spot[] = [
  // floor 0: entry hall, the Long Run, pens, north hall
  at(23, 40), at(33, 40),
  at(6, 27), at(18, 28), at(38, 28), at(50, 27),
  at(5, 19), at(43, 19), at(13, 34), at(48, 34),
  at(19, 5), at(36, 5),
  // floor -1: guardian's hall, kennels, the throne room
  at(16, 19, -1), at(40, 25, -1), at(4, 28, -1), at(47, 32, -1), at(18, 44, -1), at(38, 44, -1),
];
/** Cist spots, one cist each. */
export const CISTS: Spot[] = [
  at(3, 4), at(12, 11), at(52, 4), at(43, 11), at(13, 18), at(35, 18), at(3, 35),
  at(52, 5, -1), at(3, 44, -1), at(39, 34, -1), at(52, 18, -1),
];
/** Seal-stones stand in the one-tile doorways of the side vaults. */
export const SEALS: Spot[] = [at(7, 14), at(50, 14), at(43, 6, -1), at(8, 35, -1)];

const hall = (m: MapEditor, x: number, y: number, w: number, h: number, floor: number, tile = FLOOR) =>
  m.rect(x, y, w, h, tile, { floor });

/** Pens: a block of straw floor split by bars, with a barred front that has one gap per pen. */
function pens(m: MapEditor, floor: number, x: number, y: number, w: number, h: number, dividers: number[], front: number, gaps: number[]) {
  hall(m, x, y, w, h, floor, STRAW);
  for (const dx of dividers) m.rect(dx, y, 1, h, BARS, { floor });
  m.rect(x, front, w, 1, BARS, { floor });
  for (const gx of gaps) m.set(gx, front, FLOOR, { floor });
}

/** Pens in a column: straw floor x..x+w-1, a barred front at column `front` with gaps, bars between pens at rows `dividers`. */
function kennelRow(m: MapEditor, floor: number, x: number, y: number, w: number, h: number, front: number, dividers: number[], gaps: number[]) {
  hall(m, x, y, w, h, floor, STRAW);
  m.rect(front, y, 1, h, BARS, { floor });
  for (const dy of dividers) m.rect(x, dy, w, 1, BARS, { floor });
  for (const gy of gaps) m.set(front, gy, FLOOR, { floor });
}

export default (b: MapBuilder): string => {
  const m = b.newMap('houndbarrow', {
    width: 56,
    height: 48,
    floors: [0, -1],
    tilesets: ['barrowtakers:bt-tiles-hound'],
    layers: [{ id: 'ground', pass: 'ground' }],
  });
  m.fill(WALL, { floor: 0 }).fill(WALL, { floor: -1 });

  // ---- Floor 0 ----
  hall(m, 27, 45, 3, 2, 0); // the mouth's throat
  m.set(MOUTH_TILE.x, MOUTH_TILE.y, MOUTH);
  hall(m, 21, 38, 15, 7, 0); // entry hall
  hall(m, 27, 31, 3, 7, 0); // the passage, earthfall band at y 34
  hall(m, 2, 25, 52, 6, 0); // the Long Run
  // North pens (y 17-23) behind bars at y 24; the middle is the open way north.
  pens(m, 0, 2, 17, 52, 8, [9, 17, 25, 31, 39, 47], 24, [5, 13, 21, 26, 27, 28, 29, 30, 35, 43, 50]);
  hall(m, 26, 17, 5, 8, 0); //   the way north between the pens
  // South pens (y 31-36), barred at y 31, on either side of the passage.
  pens(m, 0, 2, 31, 18, 6, [10], 31, [6, 14]);
  pens(m, 0, 37, 31, 17, 6, [45], 31, [41, 49]);
  hall(m, 2, 3, 12, 10, 0); // west vault
  hall(m, 7, 13, 1, 4, 0); //   its door (seal-stone at y 14)
  hall(m, 42, 3, 12, 10, 0); // east vault
  hall(m, 50, 13, 1, 4, 0); //   its door (seal-stone at y 14)
  hall(m, 17, 3, 22, 8, 0); // north hall
  hall(m, 27, 11, 3, 6, 0);
  m.set(28, 5, DOWN, { floor: 0 });
  m.place({ id: 'stairs_down', type: 'stairs', x: 28, y: 5, floor: 0, props: { to: { floor: -1, x: 28, y: 6 } } });

  // ---- Floor -1: the kennels below ----
  hall(m, 20, 2, 17, 7, -1); // landing
  m.set(28, 5, UP, { floor: -1 });
  m.place({ id: 'stairs_up', type: 'stairs', x: 28, y: 5, floor: -1, props: { to: { floor: 0, x: 28, y: 6 } } });
  hall(m, 27, 9, 3, 8, -1); // the Hound Walk
  hall(m, 14, 17, 29, 11, -1); // guardian's hall
  hall(m, 2, 10, 10, 24, -1); // west kennels: pens along the west wall, barred at x 6
  kennelRow(m, -1, 2, 10, 4, 24, 6, [15, 21, 27], [12, 18, 24, 30]);
  hall(m, 12, 21, 2, 1, -1);
  hall(m, 45, 17, 9, 20, -1); // east kennels: pens along the east wall, barred at x 49
  kennelRow(m, -1, 50, 17, 4, 20, 49, [22, 27, 32], [19, 24, 29, 34]);
  hall(m, 43, 22, 2, 1, -1);
  hall(m, 45, 4, 9, 10, -1); // east vault (behind the third seal-stone)
  hall(m, 37, 6, 8, 1, -1); //   the way to it, sealed at x 43
  hall(m, 2, 38, 10, 8, -1); // west vault (behind the fourth seal-stone)
  hall(m, 8, 34, 1, 4, -1); //   its door, sealed at y 35
  hall(m, 27, 28, 3, 5, -1); // the way to the throne
  hall(m, 16, 33, 25, 13, -1); // the Kennel Throne room
  m.rect(25, 39, 7, 3, DAIS, { floor: -1 });

  for (const g of GRAVES) {
    m.set(g.x, g.y, GRAVE, { floor: g.floor });
    m.place({ id: `grave_${g.floor === 0 ? '' : 'b'}${g.x}_${g.y}`, type: 'grave', x: g.x, y: g.y, floor: g.floor });
  }

  // Spawners never refill inside one instance (a run is far shorter than a day): what is broken stays broken.
  // ENGINE-GAP: https://github.com/djcrafter999/flagstone-engine/issues/26. Remove when the engine can make a spawner that never refills.
  const NEVER = 86_400_000;
  CISTS.forEach((c, i) =>
    m.place({ id: `cist_${i + 1}`, type: 'npc_spawner', x: c.x, y: c.y, floor: c.floor, props: { npc: 'barrowtakers:cist_hound', respawnMs: NEVER } }),
  );
  SEALS.forEach((c, i) =>
    m.place({ id: `seal_${i + 1}`, type: 'npc_spawner', x: c.x, y: c.y, floor: c.floor, props: { npc: 'barrowtakers:seal_stone', respawnMs: NEVER } }),
  );

  // The barrow at Sleeping: hounds asleep in the pens, hound-wights on the Long Run and in the kennels.
  const SLEEPING: [string, string, Spot, number][] = [
    ['hounds_pen_b', 'barrow_hound', at(13, 20), 2],
    ['hounds_pen_e', 'barrow_hound', at(43, 21), 2],
    ['hounds_pen_sw', 'barrow_hound', at(6, 34), 1],
    ['hounds_pen_se', 'barrow_hound', at(41, 34), 1],
    ['wights_run_west', 'hound_wight', at(10, 27), 1],
    ['wights_run_east', 'hound_wight', at(46, 28), 1],
    ['wight_north', 'hound_wight', at(28, 8), 1],
    ['hounds_west_kennels', 'barrow_hound', at(9, 20, -1), 2],
    ['hounds_east_kennels', 'barrow_hound', at(47, 26, -1), 2],
    ['wights_guardian_hall', 'hound_wight', at(20, 23, -1), 2],
    ['wight_throne', 'hound_wight', at(34, 43, -1), 1],
  ];
  for (const [id, npc, c, count] of SLEEPING)
    m.place({ id, type: 'npc_spawner', x: c.x, y: c.y, floor: c.floor, props: { npc: `barrowtakers:${npc}`, count, radius: 2, respawnMs: NEVER } });

  m.place({ id: 'throne_houndbarrow', type: 'trigger', x: THRONE_DOOR.x, y: THRONE_DOOR.y, floor: THRONE_DOOR.floor, props: { onEnter: 'barrowtakers:reached' } });
  m.place({
    id: 'mouth',
    type: 'portal',
    x: MOUTH_TILE.x,
    y: MOUTH_TILE.y,
    // Two tiles out on the road, off the mouth.
    props: { to: { map: 'barrowtakers:downs', x: 70, y: 25 } },
  });
  m.place({ id: 'entry', type: 'spawn_point', x: ENTRY.x, y: ENTRY.y });

  m.props({
    instancePolicy: 'perParty',
    properties: {
      lighting: { ambient: '#40372e' },
      music: 'barrowtakers:music_barrow_a',
      barrow: {
        tier: 2,
        king: 'barrowtakers:cyneward_risen',
        guardian: 'barrowtakers:kennel_guardian',
        guardianSpot: GUARDIAN_SPOT,
        throneSpot: THRONE_SPOT,
        entry: ENTRY,
        wight: 'barrowtakers:hound_wight',
        earthfallTile: 'barrowtakers:bt-tiles-hound/11',
        earthfall: EARTHFALL,
      },
    },
  });
  return 'Built Houndbarrow.';
};
