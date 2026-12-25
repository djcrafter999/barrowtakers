import type { MapBuilder } from '@flagstone-engine/schema';

/**
 * Builds Marrowby (docs/content.md, Maps). The Lychgate yard
 * (spawn and respawn) in the west, the Market Cross in the middle, the
 * Drowned Lamb north of it, Quennell's Antiquities north-east, the Saltwell
 * chapel south-west with its four cleansing circles, the Reeve's Hall
 * south-east, Cray's smithy north-east and the east gate to the Downs.
 * Gessop's stall and Old Pell are on the Cross; Brother Amis keeps the
 * graves of the Lychgate yard. No hostile spawners (R41).
 *
 * Rebuild: rm -r content/maps/marrowby && npx flagstone map script map-scripts/marrowby.ts
 */

const T = (i: number) => `bt-tiles/${i}`;
const COBBLES = T(0);
const WALL = T(1);
const CHAPEL = T(3);
const CIRCLE = T(4);
const GRASS = T(6);
const SCRUB = T(7);
const CROSS = T(13);
const COUNTER = T(14);
const GATE = T(19);
const GRAVE = T(10);
const PATH = T(20);

/** Where takers wake (spawn and respawn, R4). Keep in step with flagstone.config.ts. */
export const LYCHGATE = { x: 7, y: 27 };
/** Where the townsfolk stand. */
export const TALLOW = { x: 31, y: 13 };
export const QUENNELL = { x: 46, y: 17 };
export const HESSEL = { x: 15, y: 42 };
export const REEVE = { x: 47, y: 40 };
export const CRAY = { x: 55, y: 7 };
export const GESSOP = { x: 37, y: 22 };
export const AMIS = { x: 7, y: 23 };
export const PELL = { x: 27, y: 30 };
/** The east gate: its portal leads to the Downs. */
export const EAST_GATE = { x: 63, y: 27 };
/** The four cleansing circles (R27). */
export const CIRCLES = [
  { x: 12, y: 40 },
  { x: 18, y: 40 },
  { x: 12, y: 44 },
  { x: 18, y: 44 },
];

export default (b: MapBuilder): string => {
  const m = b.newMap('marrowby', {
    width: 64,
    height: 56,
    tilesets: ['barrowtakers:bt-tiles'],
    layers: [{ id: 'ground', pass: 'ground' }],
  });
  m.fill(GRASS).rect(0, 0, 64, 56, WALL, { outline: true });
  m.scatter(SCRUB, { count: 90, seed: 7, onTile: GRASS });

  // Streets: the high street west to east, and the way south past the Cross.
  m.rect(13, 26, 50, 3, COBBLES);
  m.rect(30, 19, 3, 36, COBBLES);
  // The Market Cross: an open square for trading, the cross at its heart.
  m.rect(24, 21, 16, 13, COBBLES);
  m.set(31, 24, CROSS);
  // R43: a taker hawking from the square is "at Market Cross" (the curses module's `place` property).
  m.props({ properties: { music: 'barrowtakers:music_marrowby', place: { name: 'Marrowby', areas: [{ name: 'Market Cross', x: 24, y: 21, width: 16, height: 13 }] } } });

  // The Lychgate yard, where takers wake; its gate opens east onto the high street.
  m.rect(2, 21, 11, 13, GRASS);
  m.rect(2, 21, 11, 13, WALL, { outline: true });
  m.rect(12, 26, 1, 3, GATE);
  m.rect(3, 26, 9, 3, PATH);

  // The Drowned Lamb (Tallow), door south onto the square.
  m.room(25, 10, 12, 9, { floor: COBBLES, wall: WALL, doors: [{ x: 31, y: 18, tile: COBBLES }] });
  // Quennell's Antiquities, door south onto the high street.
  m.room(42, 14, 10, 8, { floor: COBBLES, wall: WALL, doors: [{ x: 46, y: 21, tile: COBBLES }] });
  m.rect(46, 22, 1, 4, COBBLES);
  // The Saltwell chapel (Hessel): its floor is saltwell (R17), with four circles (R27).
  m.room(8, 36, 15, 13, { floor: CHAPEL, wall: WALL, doors: [{ x: 15, y: 36, tile: CHAPEL }] });
  for (const c of CIRCLES) m.set(c.x, c.y, CIRCLE);
  m.rect(15, 29, 1, 7, COBBLES);
  // The Reeve's Hall.
  m.room(40, 36, 15, 11, { floor: COBBLES, wall: WALL, doors: [{ x: 47, y: 36, tile: COBBLES }] });
  m.rect(47, 29, 1, 7, COBBLES);

  // Cray's smithy (north-east), door south, a lane down to the high street.
  m.room(51, 3, 10, 8, { floor: PATH, wall: WALL, doors: [{ x: 55, y: 10, tile: PATH }] });
  m.rect(55, 11, 1, 15, PATH);
  // Gessop's charm stall on the north-east corner of the Cross: a counter with her behind it.
  m.rect(36, 23, 3, 1, COUNTER);
  // Brother Amis's yard: two rows of graves in the Lychgate yard, either side of the path.
  for (let x = 4; x <= 10; x += 2) {
    m.set(x, 23, GRAVE);
    m.set(x, 31, GRAVE);
  }

  // The east gate to the Downs.
  m.rect(63, 26, 1, 3, GATE);
  // Townsfolk: Tallow behind the Lamb's counter, Quennell among his cases, Hessel between her circles, the Reeve in his Hall.
  m.place({ id: 'tallow', type: 'npc_spawner', x: TALLOW.x, y: TALLOW.y, props: { npc: 'barrowtakers:corvin_tallow' } });
  m.place({ id: 'quennell', type: 'npc_spawner', x: QUENNELL.x, y: QUENNELL.y, props: { npc: 'barrowtakers:ilberd_quennell' } });
  m.place({ id: 'hessel', type: 'npc_spawner', x: HESSEL.x, y: HESSEL.y, props: { npc: 'barrowtakers:mother_hessel' } });
  m.place({ id: 'reeve', type: 'npc_spawner', x: REEVE.x, y: REEVE.y, props: { npc: 'barrowtakers:reeve_hasket' } });
  m.place({ id: 'gessop', type: 'npc_spawner', x: GESSOP.x, y: GESSOP.y, props: { npc: 'barrowtakers:nan_gessop' } });
  m.place({ id: 'cray', type: 'npc_spawner', x: CRAY.x, y: CRAY.y, props: { npc: 'barrowtakers:tobin_cray' } });
  m.place({ id: 'amis', type: 'npc_spawner', x: AMIS.x, y: AMIS.y, props: { npc: 'barrowtakers:brother_amis' } });
  m.place({ id: 'pell', type: 'npc_spawner', x: PELL.x, y: PELL.y, props: { npc: 'barrowtakers:old_pell' } });
  m.place({ id: 'lychgate', type: 'spawn_point', x: LYCHGATE.x, y: LYCHGATE.y });
  m.place({
    id: 'to_downs',
    type: 'portal',
    x: EAST_GATE.x,
    y: EAST_GATE.y,
    props: { to: { map: 'barrowtakers:downs', x: 2, y: 48 } },
  });
  return 'Built Marrowby.';
};
