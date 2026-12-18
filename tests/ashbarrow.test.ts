import { fileURLToPath } from 'node:url';
import type {} from '@flagstone-engine/flags/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { MOUTHS } from '../map-scripts/downs.ts';
import { ENTRY, MOUTH_TILE } from '../map-scripts/ashbarrow.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

scenario('a tier-2 taker walks up to Ashbarrow\'s door, arrives at its entry, and walks out by its mouth', async (t) => {
  const world = await t.startGame(game);
  const ann = await world.bot('ann');
  world.server.modules.use('flags').set(ann.self().id as EntityId, 'charter_tier', 2);
  const mouth = MOUTHS.ashbarrow;
  world.command(`teleport ann ${mouth.x} ${mouth.y + 2} 0 barrowtakers:downs`);
  await ann.waitFor(() => ann.mapId() === R('downs'), { what: 'the Downs' });
  await world.advance({ ticks: 2 });
  await ann.intent('core:moveTo', { x: mouth.x, y: mouth.y, floor: 0 });
  await ann.waitFor(() => ann.mapId() === R('ashbarrow'), { what: 'Ashbarrow', timeoutTicks: 60 });
  expect({ x: ann.self().x, y: ann.self().y }).toEqual({ x: ENTRY.x, y: ENTRY.y });
  await ann.intent('core:moveTo', { x: MOUTH_TILE.x, y: MOUTH_TILE.y, floor: 0 });
  await ann.waitFor(() => ann.mapId() === R('downs'), { what: 'out by the mouth', timeoutTicks: 60 });
  expect({ x: ann.self().x, y: ann.self().y }).toEqual({ x: mouth.x, y: mouth.y + 2 });
});

scenario('ash slows a taker: six tiles of ash take a quarter longer than six of swept floor', async (t) => {
  const world = await t.startGame(game);
  const ann = await world.bot('ann');
  world.server.modules.use('flags').set(ann.self().id as EntityId, 'charter_tier', 2);
  const walk = async (from: { x: number; y: number }, to: { x: number; y: number }) => {
    world.command(`teleport ann ${from.x} ${from.y} -1 barrowtakers:ashbarrow`);
    await ann.waitFor(() => ann.mapId() === R('ashbarrow') && ann.self().x === from.x && ann.self().y === from.y, { what: 'the start' });
    await world.advance({ ticks: 2 });
    let ticks = 0;
    await ann.intent('core:moveTo', { x: to.x, y: to.y, floor: -1 });
    while (ann.self().x !== to.x || ann.self().y !== to.y) {
      await world.advance({ ticks: 1 });
      if (++ticks > 400) throw new Error('never arrived');
    }
    return ticks;
  };
  const swept = await walk({ x: 22, y: 19 }, { x: 28, y: 19 }); // the guardian hall's swept middle
  const ash = await walk({ x: 30, y: 23 }, { x: 36, y: 23 }); // its ash-deep edge
  expect(ash / swept).toBeGreaterThan(1.15);
  expect(ash / swept).toBeLessThan(1.35);
});
