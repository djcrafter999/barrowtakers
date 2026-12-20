import type { MapBuilder, MapEditor } from '@flagstone-engine/schema';

/**
 * Builds Twinbarrow, the mirrored barrow of the Twin Kings, Osred and Oswy
 * (docs/content.md, Maps; docs/design.md, Maps: the barrow grammar).
 *
 * The barrow is two wings, each the mirror of the other across the middle
 * column (x 32): whatever is at x on one side is at 64 - x on the other.
 * The middle is shared: the mouth, the entry hall, the passage with the
 * earthfall band, the Parting where the wings divide, and below, the
 * Meeting Court and the Twin Thrones where they come together again.
 *
 * Floor 0: the mouth (south) and entry hall; the passage north with the
 * earthfall band across it; the Parting, with doors west and east into
 * the two wing halls; a vault behind a seal-stone north of each wing; the
 * north gallery between them; stairs down in the north of each wing.
 * Floor -1: the two wing landings and halls; a vault behind a seal-stone
 * south of each; passages in to the Meeting Court (the guardian's spot);
 * the Twin Thrones room at the deepest point, a dais for each king (trigger
 * `throne_twinbarrow` at its door).
 * 20 graves, 12 cists, 4 seal-stones, every one mirrored; twin shades (in
 * pairs) and mirror-wights at Sleeping, also mirrored.
 *
 * Rebuild: rm -r content/maps/twinbarrow && npx flagstone map script map-scripts/twinbarrow.ts
 */

const T = (i: number) => `bt-tiles-twin/${i}`;
const WALL = T(8);
const FLOOR = T(9);
const GRAVE = T(10);
const MOUTH = T(12);
const DAIS = T(17);
const DOWN = T(21);
const UP = T(22);
const MIRROR = T(30);

type Spot = { x: number; y: number; floor: number };
const at = (x: number, y: number, floor = 0): Spot => ({ x, y, floor });

/** The mirror line: a tile at x has its twin at 64 - x. */
export const MIRROR_X = 32;
export const mirror = (s: Spot): Spot => ({ ...s, x: 2 * MIRROR_X - s.x });
/** Each spot listed for the west, followed by its east twin. */
const twins = (west: Spot[]): Spot[] => west.flatMap((s) => (s.x === MIRROR_X ? [s] : [s, mirror(s)]));

/** The mouth: its portal leads back to the Downs; arrivals stand just inside. */
export const MOUTH_TILE = at(32, 46);
export const ENTRY = at(32, 43);
/** The earthfall band across the passage north of the entry hall (R35). */
export const EARTHFALL = [at(31, 34), at(32, 34), at(33, 34)];
export const GUARDIAN_SPOT = at(32, 24, -1);
/** Osred's throne (west) and Oswy's (east), mirrored across the throne room. */
export const OSRED_THRONE = at(27, 5, -1);
export const OSWY_THRONE = mirror(OSRED_THRONE);
/** The door of the Twin Thrones room. */
export const THRONE_DOOR = at(32, 13, -1);
/** The stairs down in each wing (and up from each landing). */
export const STAIRS = twins([at(10, 16)]);
export const GRAVES: Spot[] = twins([
  // floor 0: entry hall, the Parting, the wing halls, the north gallery
  at(27, 40), at(24, 24), at(8, 19), at(14, 28), at(28, 12),
  // floor -1: the wing halls, the Meeting Court, the Twin Thrones room
  at(8, 20, -1), at(14, 27, -1), at(26, 20, -1), at(26, 28, -1), at(22, 9, -1),
]);
/** Cist spots, one cist each: three in each wing. */
export const CISTS: Spot[] = twins([at(5, 4), at(10, 7), at(5, 28), at(5, 37, -1), at(10, 41, -1), at(5, 13, -1)]);
/** Seal-stones stand in the one-tile doorways of the four vaults. */
export const SEALS: Spot[] = twins([at(7, 11), at(7, 32, -1)]);

export default (b: MapBuilder): string => {
  const m = b.newMap('twinbarrow', {
    width: 64,
    height: 48,
    floors: [0, -1],
    tilesets: ['barrowtakers:bt-tiles-twin'],
    layers: [{ id: 'ground', pass: 'ground' }],
  });
  m.fill(WALL, { floor: 0 }).fill(WALL, { floor: -1 });
  /** A room and its mirror (one room when it straddles the middle column). */
  const room = (e: MapEditor, x: number, y: number, w: number, h: number, floor: number, tile = MIRROR) => {
    e.rect(x, y, w, h, tile, { floor });
    const mx = 2 * MIRROR_X + 1 - x - w;
    if (mx !== x) e.rect(mx, y, w, h, tile, { floor });
  };
  const put = (s: Spot, tile: string) => {
    m.set(s.x, s.y, tile, { floor: s.floor });
    const t = mirror(s);
    if (t.x !== s.x) m.set(t.x, t.y, tile, { floor: t.floor });
  };

  // ---- Floor 0 ----
  room(m, 31, 45, 3, 2, 0, FLOOR); // the mouth's throat
  m.set(MOUTH_TILE.x, MOUTH_TILE.y, MOUTH);
  room(m, 25, 38, 15, 7, 0, FLOOR); // entry hall
  room(m, 31, 31, 3, 7, 0, FLOOR); // the passage, earthfall band at y 34
  room(m, 22, 22, 21, 9, 0); // the Parting
  room(m, 32, 22, 1, 9, 0, FLOOR); //   a seam of old floor down its middle, where the mirror meets
  room(m, 18, 25, 4, 3, 0); // doors into the wings
  room(m, 4, 14, 14, 17, 0); // the wing halls
  room(m, 3, 2, 10, 8, 0); // the wing vaults
  room(m, 7, 10, 1, 4, 0); //   their doors (seal-stones at y 11)
  room(m, 26, 10, 13, 9, 0); // the north gallery between the wings
  room(m, 31, 19, 3, 3, 0);
  for (const s of STAIRS) {
    m.set(s.x, s.y, DOWN);
    m.place({ id: `stairs_down_${s.x < MIRROR_X ? 'west' : 'east'}`, type: 'stairs', x: s.x, y: s.y, floor: 0, props: { to: { floor: -1, x: s.x, y: s.y + 1 } } });
  }

  // ---- Floor -1: where the twins lie ----
  room(m, 4, 12, 14, 19, -1); // the wing landings and halls
  room(m, 3, 34, 10, 10, -1); // the lower vaults
  room(m, 7, 31, 1, 3, -1); //   their doors (seal-stones at y 32)
  room(m, 18, 22, 6, 3, -1); // the ways in to the Meeting Court
  room(m, 24, 18, 17, 13, -1); // the Meeting Court
  room(m, 32, 18, 1, 13, -1, FLOOR);
  room(m, 31, 12, 3, 6, -1); // the way to the thrones
  room(m, 20, 2, 25, 10, -1); // the Twin Thrones room
  room(m, 32, 2, 1, 10, -1, FLOOR);
  room(m, 25, 4, 5, 3, -1, DAIS); // a dais for each king
  for (const s of STAIRS) {
    m.set(s.x, s.y, UP, { floor: -1 });
    m.place({ id: `stairs_up_${s.x < MIRROR_X ? 'west' : 'east'}`, type: 'stairs', x: s.x, y: s.y, floor: -1, props: { to: { floor: 0, x: s.x, y: s.y + 1 } } });
  }

  for (const g of GRAVES) {
    put(g, GRAVE);
    m.place({ id: `grave_${g.floor === 0 ? '' : 'b'}${g.x}_${g.y}`, type: 'grave', x: g.x, y: g.y, floor: g.floor });
  }

  // Spawners never refill inside one instance (a run is far shorter than a day): what is broken stays broken.
  // ENGINE-GAP: https://github.com/djcrafter999/flagstone-engine/issues/26. Remove when the engine can make a spawner that never refills.
  const NEVER = 86_400_000;
  CISTS.forEach((c, i) => m.place({ id: `cist_${i + 1}`, type: 'npc_spawner', x: c.x, y: c.y, floor: c.floor, props: { npc: 'barrowtakers:cist_twin', respawnMs: NEVER } }));
  SEALS.forEach((c, i) => m.place({ id: `seal_${i + 1}`, type: 'npc_spawner', x: c.x, y: c.y, floor: c.floor, props: { npc: 'barrowtakers:seal_stone', respawnMs: NEVER } }));

  // The barrow at Sleeping, the same on both sides: a twin shade in each spot (each brings its pair,
  // scripts/twins.ts), and mirror-wights standing where the other wing has one too.
  const SLEEPING: [string, string, Spot][] = [
    ['shades_parting', 'twin_shade', at(27, 27)],
    ['shades_wing', 'twin_shade', at(10, 24)],
    ['wight_gallery', 'mirror_wight', at(29, 15)],
    ['wight_wing', 'mirror_wight', at(13, 18)],
    ['shades_hall_below', 'twin_shade', at(11, 25, -1)],
    ['wights_court', 'mirror_wight', at(28, 24, -1)],
    ['shades_vault_below', 'twin_shade', at(8, 39, -1)],
  ];
  for (const [id, npc, c] of SLEEPING)
    for (const [side, s] of [['west', c], ['east', mirror(c)]] as const)
      m.place({ id: `${id}_${side}`, type: 'npc_spawner', x: s.x, y: s.y, floor: s.floor, props: { npc: `barrowtakers:${npc}`, count: 1, radius: 1, respawnMs: NEVER } });

  m.place({ id: 'throne_twinbarrow', type: 'trigger', x: THRONE_DOOR.x, y: THRONE_DOOR.y, floor: THRONE_DOOR.floor, props: { onEnter: 'barrowtakers:reached' } });
  m.place({
    id: 'mouth',
    type: 'portal',
    x: MOUTH_TILE.x,
    y: MOUTH_TILE.y,
    // Two tiles out on the road, off the mouth.
    props: { to: { map: 'barrowtakers:downs', x: 110, y: 19 } },
  });
  m.place({ id: 'entry', type: 'spawn_point', x: ENTRY.x, y: ENTRY.y });

  m.props({
    instancePolicy: 'perParty',
    properties: {
      lighting: { ambient: '#3c3c44' },
      music: 'barrowtakers:music_barrow_a',
      barrow: {
        tier: 3,
        king: 'barrowtakers:osred_risen',
        guardian: 'barrowtakers:twin_guardian',
        guardianSpot: GUARDIAN_SPOT,
        throneSpot: OSRED_THRONE,
        twin: { king: 'barrowtakers:oswy_risen', throneSpot: OSWY_THRONE },
        entry: ENTRY,
        wight: 'barrowtakers:mirror_wight',
        earthfallTile: 'barrowtakers:bt-tiles-twin/11',
        earthfall: EARTHFALL,
      },
    },
  });
  return 'Built Twinbarrow.';
};
