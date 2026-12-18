import { fileURLToPath } from 'node:url';
import { Bag } from '@flagstone-engine/inventory/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { CRAY } from '../map-scripts/marrowby.ts';
import type {} from '../modules/callings/shared.ts';
import { answer, talkTo } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

scenario("a taker buys a Taker's Coat from Cray, wears it for defense +5 and health +30, and Cray buys it back at half", async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const stats = world.server.modules.use('stats');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  world.server.modules.use('callings').choose(id, 'spade');
  inventory.addCurrency(id, 200);
  const before = { defense: stats.value(id, 'defense'), health: stats.value(id, 'health') };

  await talkTo(world, ann, R('tobin_cray'), CRAY);
  await answer(world, ann, 'Show me your iron.');
  const money = inventory.currency(id);
  expect(await ann.intent('shops:buy', { index: 2 })).toEqual({ ok: true }); // cap, boots, coat
  expect(inventory.currency(id)).toBe(money - 120);
  const slots = () => world.server.world.instanceOf(id)?.entities.get(id, Bag)?.slots ?? [];
  const at = slots().findIndex((s) => s?.item === R('takers_coat'));
  expect(at).toBeGreaterThanOrEqual(0);

  // On over the jerkin (defense +2, health +10): the jerkin comes off into the bag.
  expect(await ann.intent('inventory:move', { from: { bag: at }, to: { equip: 'chest' } })).toEqual({ ok: true });
  expect(inventory.equipped(id).chest).toBe(R('takers_coat'));
  expect(stats.value(id, 'defense')).toBe(before.defense - 2 + 5);
  expect(stats.value(id, 'health')).toBe(before.health - 10 + 30);

  // Back into the bag, and sold to Cray at half; he takes the jerkin too, and refuses a tonic.
  expect(await ann.intent('inventory:move', { from: { equip: 'chest' }, to: { bag: 19 } })).toEqual({ ok: true });
  const sell = async (item: string) => {
    const slot = slots().findIndex((s) => s?.item === R(item));
    const was = inventory.currency(id);
    const r = await ann.intent('shops:sell', { slot });
    return r.ok ? inventory.currency(id) - was : r;
  };
  expect(await sell('takers_coat')).toBe(60);
  expect(await sell('waxed_jerkin')).toBe(4);
  inventory.give(id, R('tonic_small'), 1);
  expect(await sell('tonic_small')).toMatchObject({ ok: false });
});
