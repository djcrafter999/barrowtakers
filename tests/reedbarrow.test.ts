import { fileURLToPath } from 'node:url';
import type {} from '@flagstone-engine/flags/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { MOUTHS } from '../map-scripts/downs.ts';
import { ENTRY, MOUTH_TILE } from '../map-scripts/reedbarrow.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

scenario('a chartered taker crosses the causeway into Reedbarrow, arrives at its entry, and walks out by its mouth', async (t) => {
  const world = await t.startGame(game);
  const ann = await world.bot('ann');
  world.server.modules.use('flags').set(ann.self().id as EntityId, 'charter_tier', 1);
  const mouth = MOUTHS.reedbarrow;
  world.command(`teleport ann ${mouth.x} ${mouth.y - 2} 0 barrowtakers:downs`);
  await ann.waitFor(() => ann.mapId() === R('downs'), { what: 'the Downs' });
  await world.advance({ ticks: 2 });
  await ann.intent('core:moveTo', { x: mouth.x, y: mouth.y, floor: 0 });
  await ann.waitFor(() => ann.mapId() === R('reedbarrow'), { what: 'Reedbarrow', timeoutTicks: 60 });
  expect({ x: ann.self().x, y: ann.self().y }).toEqual({ x: ENTRY.x, y: ENTRY.y });
  await ann.intent('core:moveTo', { x: MOUTH_TILE.x, y: MOUTH_TILE.y, floor: 0 });
  await ann.waitFor(() => ann.mapId() === R('downs'), { what: 'out by the mouth', timeoutTicks: 60 });
  expect({ x: ann.self().x, y: ann.self().y }).toEqual({ x: mouth.x, y: mouth.y - 2 });
});
