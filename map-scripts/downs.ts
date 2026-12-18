import type { MapBuilder } from '@flagstone-engine/schema';

/**
 * Builds the Saltmarsh Downs (docs/content.md, Maps) at full size: the M1
 * part. The chalk road runs from the Marrowby gate in the west to the
 * Brinebarrow mouth; the rest is placeholder downland, filled in M2 (the
 * other five mouths, the marsh, the Takers' Stone, adders).
 *
 * Rebuild: rm -r content/maps/downs && npx flagstone map script map-scripts/downs.ts
 */

const T = (i: number) => `bt-tiles/${i}`;
const CHALK = T(5);
const GRASS = T(6);
const SCRUB = T(7);
const MOUTH = T(12);
const MOUND = T(18);
const GATE = T(19);

/** Where the road from Marrowby arrives, and the gate back. */
export const MARROWBY_GATE = { x: 0, y: 48 };
export const FROM_MARROWBY = { x: 2, y: 48 };
/** The Brinebarrow mouth (the portal into the barrow) and the tile in front of it. */
export const BRINEBARROW_MOUTH = { x: 40, y: 30 };
export const BEFORE_BRINEBARROW = { x: 40, y: 31 };

export default (b: MapBuilder): string => {
  const m = b.newMap('downs', {
    width: 128,
    height: 96,
    tilesets: ['barrowtakers:bt-tiles'],
    layers: [{ id: 'ground', pass: 'ground' }],
  });
  m.fill(GRASS).rect(0, 0, 128, 96, MOUND, { outline: true });
  m.scatter(SCRUB, { count: 900, seed: 11, onTile: GRASS });

  // The chalk road: east from the gate, then north-east up to Brinebarrow.
  m.rect(0, 47, 22, 3, CHALK);
  for (let i = 0; i <= 16; i++) m.rect(21 + i, 47 - i, 3, 3, CHALK);
  m.rect(37, 31, 3, 3, CHALK);
  m.rect(39, 31, 3, 2, CHALK);

  // Brinebarrow: a long mound with its mouth in the south face.
  m.rect(36, 25, 9, 6, MOUND);
  m.set(BRINEBARROW_MOUTH.x, BRINEBARROW_MOUTH.y, MOUTH);

  m.rect(MARROWBY_GATE.x, 47, 1, 3, GATE);
  m.place({
    id: 'to_marrowby',
    type: 'portal',
    x: MARROWBY_GATE.x,
    y: MARROWBY_GATE.y,
    props: { to: { map: 'barrowtakers:marrowby', x: 61, y: 27 } },
  });
  m.place({
    id: 'brinebarrow_mouth',
    type: 'portal',
    x: BRINEBARROW_MOUTH.x,
    y: BRINEBARROW_MOUTH.y,
    props: { to: { map: 'barrowtakers:brinebarrow', x: 24, y: 36 } },
  });
  return 'Built the Downs (M1 part).';
};
