import { fileURLToPath } from 'node:url';
import { Bag } from '@flagstone-engine/inventory/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { Movement } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { GESSOP } from '../map-scripts/marrowby.ts';
import { SALT_REFUSED } from '../scripts/salt.ts';
import { answer, stacks, talkTo } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

scenario('a Lead Pin at the neck wards Leaden: no status, normal steps, and two Leaden relics drain as weight 1 (R14, R16)', async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const stats = world.server.modules.use('stats');
  const curses = world.server.modules.use('curses');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  const step = () => world.server.world.instanceOf(id)?.entities.get(id, Movement)?.speedMs;
  const slots = () => world.server.world.instanceOf(id)?.entities.get(id, Bag)?.slots ?? [];

  inventory.give(id, R('gull_brooch'), 2);
  await world.advance({ ticks: 1 });
  expect(stacks(world, ann, R('curse_leaden'))).toBe(2);
  expect(curses.weight(id)).toBe(2);
  expect(step()).toBe(280);

  inventory.give(id, R('lead_pin'), 1);
  const pin = slots().findIndex((s) => s?.item === R('lead_pin'));
  expect(await ann.intent('inventory:move', { from: { bag: pin }, to: { equip: 'neck' } })).toEqual({ ok: true });
  await world.advance({ ticks: 1 });
  expect(curses.warded(id)).toEqual(['leaden']);
  expect(stacks(world, ann, R('curse_leaden'))).toBe(0);
  expect(curses.weight(id)).toBe(1);
  expect(step()).toBe(200);

  // Weight 1 drains 1 Ward per 120 s.
  const start = stats.resource(id, 'ward')?.current ?? 0;
  await world.advance({ seconds: 120.5 });
  expect(stats.resource(id, 'ward')?.current).toBe(start - 1);

  // A pin wards only its own family: a Brine relic still curses.
  inventory.give(id, R('brine_torc'), 1);
  await world.advance({ ticks: 1 });
  expect(stacks(world, ann, R('curse_brine'))).toBe(1);
  expect(curses.weight(id)).toBe(2);

  // Off again: the Leaden stacks come back within a tick.
  expect(await ann.intent('inventory:move', { from: { equip: 'neck' }, to: { bag: 19 } })).toEqual({ ok: true });
  await world.advance({ ticks: 1 });
  expect(stacks(world, ann, R('curse_leaden'))).toBe(2);
  expect(curses.weight(id)).toBe(3);
});

scenario('grave-salt gives +25 Ward and Salted; a second within 10 minutes is refused and kept (R23)', async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const stats = world.server.modules.use('stats');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  inventory.addCurrency(id, 100);

  // Bought from Nan Gessop at 40.
  await talkTo(world, ann, R('nan_gessop'), GESSOP);
  await answer(world, ann, 'Show me your charms.');
  expect(await ann.intent('shops:buy', { index: 6, count: 2 })).toEqual({ ok: true });
  expect(inventory.currency(id)).toBe(20);
  expect(inventory.count(id, R('grave_salt'))).toBe(2);
  await ann.intent('shops:close', {});

  world.command('stats:set ann ward 50');
  const slot = () => (world.server.world.instanceOf(id)?.entities.get(id, Bag)?.slots ?? []).findIndex((s) => s?.item === R('grave_salt'));
  expect(await ann.intent('inventory:use', { bag: slot() })).toEqual({ ok: true });
  await world.advance({ ticks: 1 });
  expect(stats.resource(id, 'ward')?.current).toBe(75);
  expect(stacks(world, ann, R('salted'))).toBe(1);
  expect(inventory.count(id, R('grave_salt'))).toBe(1);

  expect(await ann.intent('inventory:use', { bag: slot() })).toEqual({ ok: true });
  await world.advance({ ticks: 1 });
  expect(ann.heard().some((l) => l.text === SALT_REFUSED)).toBe(true);
  expect(stats.resource(id, 'ward')?.current).toBe(75);
  expect(inventory.count(id, R('grave_salt'))).toBe(1);

  // Ten minutes on, the salt works again.
  await world.advance({ seconds: 601 });
  world.command('stats:set ann ward 50');
  expect(await ann.intent('inventory:use', { bag: slot() })).toEqual({ ok: true });
  await world.advance({ ticks: 1 });
  expect(stats.resource(id, 'ward')?.current).toBe(75);
  expect(inventory.count(id, R('grave_salt'))).toBe(0);
});
