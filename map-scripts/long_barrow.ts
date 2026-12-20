import type { MapBuilder, MapEditor } from '@flagstone-engine/schema';

/**
 * Builds the Long Barrow, the grave of Saelred the Unburied
 * (docs/content.md, Maps; docs/design.md, Maps: the barrow grammar).
 *
 * A long, narrow mound, 32 x 96, entered from its north end; each floor
 * runs the whole length the other way, so the way to the Lid is the
 * longest walk in any barrow.
 * Floor 0: the mouth (north) and entry hall; the passage south with the
 * earthfall band across it; the processional way, a broad road south
 * lined with grave alcoves, a vault behind a seal-stone off each side;
 * the south hall with the stairs down.
 * Floor -1: the landing in the south; the court, where the Steward's
 * Shade keeps his place (the guardian's spot), a vault behind a seal-stone
 * off each of its north corners; the long stair-road north to the stairs down.
 * Floor -2: the landing in the north; the Lid chamber, with Saelred's
 * coffin on its dais and the Lid at its head (trigger `lid_reached` at the
 * chamber's door; Wenna waits here in Act 3).
 * 24 graves, 12 cists, 4 seal-stones; lid-crawlers and unburied courtiers
 * at Sleeping.
 *
 * Rebuild: rm -r content/maps/long_barrow && npx flagstone map script map-scripts/long_barrow.ts
 */

const T = (i: number) => `bt-tiles-long/${i}`;
const WALL = T(8);
const FLOOR = T(9);
const GRAVE = T(10);
const MOUTH = T(12);
const DAIS = T(17);
const DOWN = T(21);
const UP = T(22);
const COFFIN = T(31);

type Spot = { x: number; y: number; floor: number };
const at = (x: number, y: number, floor = 0): Spot => ({ x, y, floor });

/** The mouth, at the mound's north end: its portal leads back to the Downs; arrivals stand just inside. */
export const MOUTH_TILE = at(16, 1);
export const ENTRY = at(16, 4);
/** The earthfall band across the passage south of the entry hall (R35). */
export const EARTHFALL = [at(15, 11), at(16, 11), at(17, 11)];
/** The court's middle, where the Steward's Shade keeps his place. */
export const GUARDIAN_SPOT = at(16, 66, -1);
/** Saelred's coffin on its dais in the Lid chamber (blocks walking), the Lid at its head, and where he rises at its foot. */
export const COFFIN_TILES = { x: 15, y: 30, w: 3, h: 5, floor: -2 };
export const LID_SPOT = at(16, 29, -2);
export const THRONE_SPOT = at(16, 36, -2);
/** Where Wenna waits in the Lid chamber (Act 3). */
export const WENNA_SPOT = at(11, 28, -2);
/** The door of the Lid chamber (trigger `lid_reached`). */
export const LID_DOOR = at(16, 19, -2);
/** The stairs: 0 to -1 at the south end, -1 to -2 at the north. */
export const STAIRS_0 = at(16, 90);
export const STAIRS_1 = at(16, 6, -1);
export const GRAVES: Spot[] = [
  // floor 0: the processional way's alcoves, both sides, south to north
  at(11, 18), at(21, 18), at(11, 30), at(21, 30), at(11, 44), at(21, 44),
  at(11, 58), at(21, 58), at(11, 72), at(21, 72), at(13, 86), at(19, 86),
  // floor -1: the stair-road and the court
  at(13, 20, -1), at(19, 20, -1), at(13, 40, -1), at(19, 40, -1),
  at(7, 58, -1), at(25, 58, -1), at(7, 76, -1), at(25, 76, -1),
  // floor -2: the Lid chamber's corners
  at(7, 22, -2), at(25, 22, -2), at(7, 42, -2), at(25, 42, -2),
];
/** Cist spots, one cist each. */
export const CISTS: Spot[] = [
  at(3, 34), at(8, 39), at(28, 62), at(24, 67), at(16, 92),
  at(3, 45, -1), at(8, 50, -1), at(28, 45, -1), at(24, 50, -1), at(10, 68, -1),
  at(9, 38, -2), at(23, 38, -2),
];
/** Seal-stones stand in the one-tile doorways of the four vaults. */
export const SEALS: Spot[] = [at(11, 37), at(21, 65), at(6, 54, -1), at(26, 54, -1)];

const hall = (m: MapEditor, x: number, y: number, w: number, h: number, floor: number, tile = FLOOR) => m.rect(x, y, w, h, tile, { floor });

export default (b: MapBuilder): string => {
  const m = b.newMap('long_barrow', {
    width: 32,
    height: 96,
    floors: [0, -1, -2],
    tilesets: ['barrowtakers:bt-tiles-long'],
    layers: [{ id: 'ground', pass: 'ground' }],
  });
  for (const f of [0, -1, -2]) m.fill(WALL, { floor: f });

  // ---- Floor 0: the processional way ----
  hall(m, 15, 1, 3, 2, 0); // the mouth's throat
  m.set(MOUTH_TILE.x, MOUTH_TILE.y, MOUTH);
  hall(m, 10, 3, 13, 6, 0); // entry hall
  hall(m, 15, 9, 3, 6, 0); // the passage, earthfall band at y 11
  hall(m, 13, 15, 7, 68, 0); // the processional way
  for (const y of [18, 30, 44, 58, 72]) {
    hall(m, 10, y - 1, 3, 3, 0); //   grave alcoves on both sides
    hall(m, 20, y - 1, 3, 3, 0);
  }
  hall(m, 2, 33, 8, 9, 0); // west vault
  hall(m, 10, 37, 3, 1, 0); //   its door (seal-stone at x 11)
  hall(m, 23, 61, 8, 9, 0); // east vault
  hall(m, 20, 65, 3, 1, 0); //   its door (seal-stone at x 21)
  hall(m, 8, 83, 17, 11, 0); // the south hall
  m.set(STAIRS_0.x, STAIRS_0.y, DOWN);
  m.place({ id: 'stairs_down_0', type: 'stairs', x: STAIRS_0.x, y: STAIRS_0.y, floor: 0, props: { to: { floor: -1, x: STAIRS_0.x, y: STAIRS_0.y - 1 } } });

  // ---- Floor -1: the court ----
  hall(m, 12, 86, 9, 7, -1); // landing
  m.set(STAIRS_0.x, STAIRS_0.y, UP, { floor: -1 });
  m.place({ id: 'stairs_up_1', type: 'stairs', x: STAIRS_0.x, y: STAIRS_0.y, floor: -1, props: { to: { floor: 0, x: STAIRS_0.x, y: STAIRS_0.y - 1 } } });
  hall(m, 4, 56, 25, 30, -1); // the court
  hall(m, 12, 61, 9, 11, -1, DAIS); //   the Steward's floor
  hall(m, 2, 44, 8, 9, -1); // west vault, north of the court
  hall(m, 6, 53, 1, 3, -1); //   its door (seal-stone at y 54)
  hall(m, 23, 44, 8, 9, -1); // east vault
  hall(m, 26, 53, 1, 3, -1); //   its door (seal-stone at y 54)
  hall(m, 13, 4, 7, 52, -1); // the stair-road north
  m.set(STAIRS_1.x, STAIRS_1.y, DOWN, { floor: -1 });
  m.place({ id: 'stairs_down_1', type: 'stairs', x: STAIRS_1.x, y: STAIRS_1.y, floor: -1, props: { to: { floor: -2, x: STAIRS_1.x, y: STAIRS_1.y + 1 } } });

  // ---- Floor -2: the Lid ----
  hall(m, 12, 3, 9, 9, -2); // landing
  m.set(STAIRS_1.x, STAIRS_1.y, UP, { floor: -2 });
  m.place({ id: 'stairs_up_2', type: 'stairs', x: STAIRS_1.x, y: STAIRS_1.y, floor: -2, props: { to: { floor: -1, x: STAIRS_1.x, y: STAIRS_1.y + 1 } } });
  hall(m, 15, 12, 3, 8, -2); // the way down to the chamber
  hall(m, 5, 20, 23, 25, -2); // the Lid chamber
  hall(m, 11, 26, 11, 13, -2, DAIS); //   the dais
  m.rect(COFFIN_TILES.x, COFFIN_TILES.y, COFFIN_TILES.w, COFFIN_TILES.h, COFFIN, { floor: -2 }); //   Saelred's coffin

  for (const g of GRAVES) {
    m.set(g.x, g.y, GRAVE, { floor: g.floor });
    m.place({ id: `grave_${g.floor === 0 ? '' : g.floor === -1 ? 'b' : 'c'}${g.x}_${g.y}`, type: 'grave', x: g.x, y: g.y, floor: g.floor });
  }

  // Spawners never refill inside one instance (a run is far shorter than a day): what is broken stays broken.
  // ENGINE-GAP: https://github.com/djcrafter999/flagstone-engine/issues/26. Remove when the engine can make a spawner that never refills.
  const NEVER = 86_400_000;
  CISTS.forEach((c, i) => m.place({ id: `cist_${i + 1}`, type: 'npc_spawner', x: c.x, y: c.y, floor: c.floor, props: { npc: 'barrowtakers:cist_long', respawnMs: NEVER } }));
  SEALS.forEach((c, i) => m.place({ id: `seal_${i + 1}`, type: 'npc_spawner', x: c.x, y: c.y, floor: c.floor, props: { npc: 'barrowtakers:seal_stone', respawnMs: NEVER } }));

  // The barrow at Sleeping: lid-crawlers scuttling along the processional way, courtiers still
  // standing at their places in the court and on the road north, crawlers under the Lid.
  const SLEEPING: [string, string, Spot, number][] = [
    ['crawlers_way_north', 'lid_crawler', at(16, 24), 2],
    ['crawlers_way_mid', 'lid_crawler', at(16, 50), 2],
    ['courtier_way_south', 'unburied_courtier', at(16, 76), 1],
    ['crawlers_south_hall', 'lid_crawler', at(12, 88), 2],
    ['courtiers_court_west', 'unburied_courtier', at(8, 70, -1), 1],
    ['courtiers_court_east', 'unburied_courtier', at(24, 70, -1), 1],
    ['crawlers_road', 'lid_crawler', at(16, 30, -1), 2],
    ['courtier_road', 'unburied_courtier', at(16, 14, -1), 1],
    ['crawlers_lid', 'lid_crawler', at(8, 32, -2), 2],
  ];
  for (const [id, npc, c, count] of SLEEPING)
    m.place({ id, type: 'npc_spawner', x: c.x, y: c.y, floor: c.floor, props: { npc: `barrowtakers:${npc}`, count, radius: 2, respawnMs: NEVER } });

  // The Lid: a dialogue object at the coffin's head (the Laying, R46).
  m.place({ id: 'the_lid', type: 'npc_spawner', x: LID_SPOT.x, y: LID_SPOT.y, floor: LID_SPOT.floor, props: { npc: 'barrowtakers:the_lid', respawnMs: NEVER } });
  // Wenna waits beside the coffin in every copy of the barrow (her Lid branches, dlg_wenna).
  m.place({ id: 'wenna_lid', type: 'npc_spawner', x: WENNA_SPOT.x, y: WENNA_SPOT.y, floor: WENNA_SPOT.floor, props: { npc: 'barrowtakers:wenna', respawnMs: NEVER } });
  m.place({ id: 'lid_reached', type: 'trigger', x: LID_DOOR.x, y: LID_DOOR.y, floor: LID_DOOR.floor, props: { onEnter: 'barrowtakers:reached' } });
  m.place({
    id: 'mouth',
    type: 'portal',
    x: MOUTH_TILE.x,
    y: MOUTH_TILE.y,
    // Two tiles out on the road, north of the mouth.
    props: { to: { map: 'barrowtakers:downs', x: 86, y: 68 } },
  });
  m.place({ id: 'entry', type: 'spawn_point', x: ENTRY.x, y: ENTRY.y });

  m.props({
    instancePolicy: 'perParty',
    properties: {
      lighting: { ambient: '#2c2924' },
      music: 'barrowtakers:music_barrow_b',
      barrow: {
        tier: 3,
        king: 'barrowtakers:saelred_unburied',
        guardian: 'barrowtakers:steward_shade',
        guardianSpot: GUARDIAN_SPOT,
        throneSpot: THRONE_SPOT,
        lid: LID_SPOT,
        entry: ENTRY,
        wight: 'barrowtakers:unburied_courtier',
        earthfallTile: 'barrowtakers:bt-tiles-long/11',
        earthfall: EARTHFALL,
      },
    },
  });
  return 'Built the Long Barrow.';
};
