import { fileURLToPath } from 'node:url';
import { Bag } from '@flagstone-engine/inventory/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { HESSEL } from '../map-scripts/marrowby.ts';
import { answer, talkTo } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

scenario('a taker buys a Focus Draught from Hessel for 15 groats, drinks it and gains 40 focus', async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const stats = world.server.modules.use('stats');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  inventory.addCurrency(id, 50);

  await talkTo(world, ann, R('mother_hessel'), HESSEL);
  await answer(world, ann, 'I need tonics.');
  expect(await ann.intent('shops:buy', { index: 1 })).toEqual({ ok: true }); // tonic, draught
  expect(inventory.currency(id)).toBe(35);
  expect(inventory.count(id, R('focus_draught'))).toBe(1);

  stats.set(id, 'focus', 5);
  const slot = world.server.world.instanceOf(id)?.entities.get(id, Bag)?.slots.findIndex((s) => s?.item === R('focus_draught')) ?? -1;
  expect(await ann.intent('inventory:use', { bag: slot })).toEqual({ ok: true });
  await world.advance({ ticks: 1 });
  expect(stats.resource(id, 'focus')?.current).toBe(45);
  expect(inventory.count(id, R('focus_draught'))).toBe(0);
});
