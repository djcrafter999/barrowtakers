import type { MapBuilder } from '@flagstone-engine/schema';

/**
 * Builds the Saltmarsh Downs (docs/content.md, Maps). The chalk road runs
 * east from the Marrowby gate; at the Takers' Stone it forks north-east to
 * Brinebarrow and on east past Houndbarrow and Ashbarrow to Twinbarrow.
 * Causeways cross the salt marsh in the south (tag `marsh`, move cost 1.5)
 * to Reedbarrow and the Long Barrow. Adders lie on chalk patches off the
 * eastern road, away from the way to Brinebarrow; marsh-hounds run in pairs
 * in the open marsh. Mouths of barrows not
 * built yet say "This barrow is not open."; the others check the charter (R40).
 *
 * Rebuild: rm -r content/maps/downs && npx flagstone map script map-scripts/downs.ts
 */

const T = (i: number) => `bt-tiles/${i}`;
const CHALK = T(5);
const GRASS = T(6);
const SCRUB = T(7);
const MOUTH = T(12);
const MARSH = T(15);
const MOUND = T(18);
const GATE = T(19);

/** Where the road from Marrowby arrives, and the gate back. */
export const MARROWBY_GATE = { x: 0, y: 48 };
export const FROM_MARROWBY = { x: 2, y: 48 };
/** The Brinebarrow mouth (the portal into the barrow) and the tile in front of it. */
export const BRINEBARROW_MOUTH = { x: 40, y: 30 };
export const BEFORE_BRINEBARROW = { x: 40, y: 31 };
/** The Takers' Stone, at the fork of the road. */
export const TAKERS_STONE = { x: 24, y: 51 };
/** The other five mouths (docs/content.md, Maps); each has the road tile before it one step south, or north for the marsh barrows. */
export const MOUTHS = {
  reedbarrow: { x: 32, y: 72, tier: 1 },
  houndbarrow: { x: 70, y: 23, tier: 2 },
  ashbarrow: { x: 100, y: 45, tier: 2 },
  twinbarrow: { x: 110, y: 17, tier: 3 },
  long_barrow: { x: 86, y: 70, tier: 3 },
} as const;
/** Where the adders lie: chalk patches off the eastern road. */
/** Where the marsh-hounds run: the open salt marsh, away from the causeways. */
export const MARSH_HOUNDS = [
  { x: 12, y: 80 },
  { x: 56, y: 84 },
  { x: 70, y: 76 },
  { x: 110, y: 82 },
];
export const ADDER_PATCHES = [
  { x: 58, y: 40 },
  { x: 80, y: 54 },
  { x: 104, y: 30 },
];

export default (b: MapBuilder): string => {
  const m = b.newMap('downs', {
    width: 128,
    height: 96,
    tilesets: ['barrowtakers:bt-tiles'],
    layers: [{ id: 'ground', pass: 'ground' }],
  });
  m.fill(GRASS).rect(0, 0, 128, 96, MOUND, { outline: true });
  // The salt marsh: the south of the Downs, its edge ragged.
  for (let x = 1; x < 127; x++) {
    const top = 60 + ((x * 7) % 5) + (x % 11 === 0 ? -2 : 0);
    m.rect(x, top, 1, 95 - top, MARSH);
  }
  m.scatter(SCRUB, { count: 900, seed: 11, onTile: GRASS });

  // The chalk road: east from the gate, then north-east up to Brinebarrow.
  m.rect(0, 47, 22, 3, CHALK);
  for (let i = 0; i <= 16; i++) m.rect(21 + i, 47 - i, 3, 3, CHALK);
  m.rect(37, 31, 3, 3, CHALK);
  m.rect(39, 31, 3, 2, CHALK);

  // The east road, and the branches north to Houndbarrow and Twinbarrow and to Ashbarrow's door.
  m.rect(22, 47, 91, 3, CHALK);
  m.rect(69, 24, 3, 23, CHALK);
  m.rect(109, 18, 3, 29, CHALK);
  m.rect(99, 46, 3, 1, CHALK);
  // Causeways south over the marsh to Reedbarrow and the Long Barrow.
  m.rect(31, 50, 3, 22, CHALK);
  m.rect(85, 50, 3, 20, CHALK);
  // Chalk patches where the adders sun themselves.
  for (const p of ADDER_PATCHES) m.rect(p.x - 3, p.y - 2, 7, 5, CHALK);

  // Brinebarrow: a long mound with its mouth in the south face.
  m.rect(36, 25, 9, 6, MOUND);
  // The other mounds. Reedbarrow and the Long Barrow open north onto their causeways.
  m.rect(28, 72, 9, 6, MOUND);
  m.rect(66, 18, 9, 6, MOUND);
  m.rect(96, 40, 9, 6, MOUND);
  m.rect(103, 11, 6, 7, MOUND).rect(112, 11, 6, 7, MOUND).rect(108, 11, 4, 7, MOUND);
  m.rect(84, 70, 5, 22, MOUND);
  // Every mouth is a trigger named `<barrow>_mouth`: the barrows module checks the charter (R40)
  // and sends the taker in, or says the barrow is not open while its map is not built.
  for (const [name, at] of Object.entries({ brinebarrow: BRINEBARROW_MOUTH, ...MOUTHS })) {
    m.set(at.x, at.y, MOUTH);
    m.place({ id: `${name}_mouth`, type: 'trigger', x: at.x, y: at.y, props: { onEnter: 'barrowtakers:barrow_mouth' } });
  }

  // The Takers' Stone at the fork, and the adders.
  m.place({ id: 'takers_stone', type: 'npc_spawner', x: TAKERS_STONE.x, y: TAKERS_STONE.y, props: { npc: 'barrowtakers:takers_stone' } });
  for (const [i, p] of ADDER_PATCHES.entries())
    m.place({ id: `adders_${i + 1}`, type: 'npc_spawner', x: p.x, y: p.y, props: { npc: 'barrowtakers:downs_adder', count: 2, radius: 2, respawnMs: 60000 } });
  // Marsh-hounds in pairs in the south marsh (M4).
  for (const [i, p] of MARSH_HOUNDS.entries())
    m.place({ id: `marsh_hounds_${i + 1}`, type: 'npc_spawner', x: p.x, y: p.y, props: { npc: 'barrowtakers:marsh_hound', count: 2, radius: 3, respawnMs: 90000 } });

  m.rect(MARROWBY_GATE.x, 47, 1, 3, GATE);
  m.place({
    id: 'to_marrowby',
    type: 'portal',
    x: MARROWBY_GATE.x,
    y: MARROWBY_GATE.y,
    props: { to: { map: 'barrowtakers:marrowby', x: 61, y: 27 } },
  });
  // The charter tier of every mouth, so mouths of barrows not built yet still check the charter (R40).
  m.props({ properties: { music: 'barrowtakers:music_downs', place: { name: 'the Downs', areas: [] }, mouths: { brinebarrow: 1, ...Object.fromEntries(Object.entries(MOUTHS).map(([name, at]) => [name, at.tier])) } } });
  return 'Built the Downs.';
};
