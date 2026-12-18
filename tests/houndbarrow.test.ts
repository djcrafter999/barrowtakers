import { fileURLToPath } from 'node:url';
import type {} from '@flagstone-engine/flags/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { MOUTHS } from '../map-scripts/downs.ts';
import { ENTRY, MOUTH_TILE } from '../map-scripts/houndbarrow.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

scenario('a tier-2 taker walks up the road into Houndbarrow, arrives at its entry, and walks out by its mouth', async (t) => {
  const world = await t.startGame(game);
  const ann = await world.bot('ann');
  world.server.modules.use('flags').set(ann.self().id as EntityId, 'charter_tier', 2);
  const mouth = MOUTHS.houndbarrow;
  world.command(`teleport ann ${mouth.x} ${mouth.y + 2} 0 barrowtakers:downs`);
  await ann.waitFor(() => ann.mapId() === R('downs'), { what: 'the Downs' });
  await world.advance({ ticks: 2 });
  await ann.intent('core:moveTo', { x: mouth.x, y: mouth.y, floor: 0 });
  await ann.waitFor(() => ann.mapId() === R('houndbarrow'), { what: 'Houndbarrow', timeoutTicks: 60 });
  expect({ x: ann.self().x, y: ann.self().y }).toEqual({ x: ENTRY.x, y: ENTRY.y });
  await ann.intent('core:moveTo', { x: MOUTH_TILE.x, y: MOUTH_TILE.y, floor: 0 });
  await ann.waitFor(() => ann.mapId() === R('downs'), { what: 'out by the mouth', timeoutTicks: 60 });
  expect({ x: ann.self().x, y: ann.self().y }).toEqual({ x: mouth.x, y: mouth.y + 2 });
});

scenario('kennel bars stop a taker but not their sight: the pens are entered only by their gaps', async (t) => {
  const world = await t.startGame(game);
  const ascii = world.ascii(0, R('houndbarrow')).split('\n');
  // Row 24 is the barred front of the north pens: walls except one gap per pen and the way north.
  const gaps = [...(ascii[24] ?? '')].flatMap((c, x) => (c === '.' ? [x] : []));
  expect(gaps).toEqual([5, 13, 21, 26, 27, 28, 29, 30, 35, 43, 50]);
});
