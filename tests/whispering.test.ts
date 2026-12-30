import { fileURLToPath } from 'node:url';
import { Bag } from '@flagstone-engine/inventory/shared';
import type { EntityId } from '@flagstone-engine/schema';
import type { MapInstance } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import type {} from '../modules/barrows/shared.ts';
import { enterBrinebarrow, stacks } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

/** Wake gained over `seconds` in the instance, from a fixed value. */
async function gained(world: Awaited<ReturnType<Parameters<Parameters<typeof scenario>[1]>[0]['startGame']>>, instance: MapInstance, seconds: number) {
  const barrows = world.server.modules.use('barrows');
  barrows.set(instance, 10);
  await world.advance({ seconds });
  return (barrows.wake(instance) ?? 0) - 10;
}

scenario('two Whispering relics carried in a barrow add 2 Wake every 30 s beyond the base; carried in town, nothing (R12)', async (t) => {
  const world = await t.startGame(game, { seed: 1 });
  const inventory = world.server.modules.use('inventory');
  const npc = world.server.modules.use('npc');
  const ann = await world.bot('ann');
  const bob = await world.bot('bob');
  await enterBrinebarrow(world, ann);
  const instance = world.server.world.instanceOf(ann.self().id as EntityId) as MapInstance;
  for (const e of npc.list(instance)) if (npc.npcOf(e) === R('shore_crab')) npc.despawn(e);

  // Bob carries two circlets in Marrowby: the barrow Ann is in gets only its base 1 per 24 s.
  inventory.give(bob.self().id as EntityId, R('reed_circlet'), 2);
  await world.advance({ ticks: 1 });
  expect(stacks(world, bob, R('curse_whispering'))).toBe(2);
  const base = await gained(world, instance, 90);
  expect(base).toBeGreaterThanOrEqual(3);
  expect(base).toBeLessThanOrEqual(5);

  // Ann carries them inside: 3 beats of 30 s add 6 more.
  inventory.give(ann.self().id as EntityId, R('reed_circlet'), 2);
  await world.advance({ ticks: 1 });
  expect(stacks(world, ann, R('curse_whispering'))).toBe(2);
  const whispered = await gained(world, instance, 90);
  expect(whispered - base).toBeGreaterThanOrEqual(5);
  expect(whispered - base).toBeLessThanOrEqual(7);
  expect(whispered).toBeGreaterThanOrEqual(3 + 6);
});

scenario('a Wax Plug at the neck stops the Whispering Wake (R12, R14)', async (t) => {
  const world = await t.startGame(game, { seed: 1 });
  const inventory = world.server.modules.use('inventory');
  const npc = world.server.modules.use('npc');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  inventory.give(id, R('wax_plug'), 1);
  const slots = () => world.server.world.instanceOf(id)?.entities.get(id, Bag)?.slots ?? [];
  const plug = slots().findIndex((s) => s?.item === R('wax_plug'));
  expect(await ann.intent('inventory:move', { from: { bag: plug }, to: { equip: 'neck' } })).toEqual({ ok: true });
  await enterBrinebarrow(world, ann);
  const instance = world.server.world.instanceOf(ann.self().id as EntityId) as MapInstance;
  for (const e of npc.list(instance)) if (npc.npcOf(e) === R('shore_crab')) npc.despawn(e);
  inventory.give(ann.self().id as EntityId, R('reed_circlet'), 2);
  await world.advance({ ticks: 1 });
  expect(stacks(world, ann, R('curse_whispering'))).toBe(0);
  const wake = await gained(world, instance, 90);
  expect(wake).toBeLessThanOrEqual(5);
});

scenario("the first relic of a family brings the curse's line; losing the last, '<Family> lifts.' (R44)", async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  const lines = () => ann.heard().map((l) => l.text);
  const slots = () => world.server.world.instanceOf(id)?.entities.get(id, Bag)?.slots ?? [];

  inventory.give(id, R('reed_circlet'), 1);
  await world.advance({ ticks: 1 });
  expect(lines()).toContain("The Reed Circlet's curse settles on you: Whispering.");

  // A second of the same family says nothing more; another family speaks for itself.
  inventory.give(id, R('reed_circlet'), 1);
  inventory.give(id, R('gull_brooch'), 1);
  await world.advance({ ticks: 1 });
  expect(lines().filter((l) => l.includes('Whispering')).length).toBe(1);
  expect(lines()).toContain("The Gull Brooch's curse settles on you: Leaden.");

  // Dropping one of two keeps the curse; dropping the last lifts it.
  const circlet = () => slots().findIndex((s) => s?.item === R('reed_circlet'));
  expect((await ann.intent('inventory:drop', { bag: circlet(), count: 1 })).ok).toBe(true);
  await world.advance({ ticks: 1 });
  expect(lines()).not.toContain('Whispering lifts.');
  expect((await ann.intent('inventory:drop', { bag: circlet() })).ok).toBe(true);
  await world.advance({ ticks: 1 });
  expect(lines()).toContain('Whispering lifts.');
  expect(lines()).not.toContain('Leaden lifts.');

  // A map change re-makes the curses without a word.
  const before = lines().length;
  await enterBrinebarrow(world, ann);
  await world.advance({ ticks: 2 });
  expect(stacks(world, ann, R('curse_leaden'))).toBe(1);
  expect(lines().slice(before).filter((l) => l.includes('settles') || l.includes('lifts'))).toEqual([]);
});
