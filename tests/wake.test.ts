import { fileURLToPath } from 'node:url';
import { GroundItem } from '@flagstone-engine/inventory/shared';
import type { EntityId } from '@flagstone-engine/schema';
import type { MapInstance } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import type {} from '../modules/barrows/shared.ts';
import { enterBrinebarrow, instanceKey, pickUp } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

async function inBarrow(t: Parameters<Parameters<typeof scenario>[1]>[0], seed = 1) {
  const world = await t.startGame(game, { seed });
  const barrows = world.server.modules.use('barrows');
  const ann = await world.bot('ann');
  await enterBrinebarrow(world, ann);
  const instance = world.server.world.instanceOf(ann.self().id as EntityId) as MapInstance;
  return { world, barrows, ann, instance };
}

scenario('Wake rises 1 per 24 s, 2 per relic lifted, 4 per seal-stone, and stops at 100 (R32)', async (t) => {
  const { world, barrows, ann, instance } = await inBarrow(t);
  const npc = world.server.modules.use('npc');
  const start = barrows.wake(instance) ?? 0;
  expect(start).toBeLessThanOrEqual(1);
  await world.advance({ seconds: 240 });
  expect((barrows.wake(instance) ?? 0) - start).toBeGreaterThanOrEqual(10);
  expect((barrows.wake(instance) ?? 0) - start).toBeLessThanOrEqual(11);
  barrows.set(instance, 10);
  await pickUp(world, ann, R('gull_brooch'));
  expect(barrows.wake(instance)).toBe(12);
  // A seal-stone broken by whatever means: its onDeath runs seal_broken. (Crabs out of the way first:
  // where they wander depends on the random stream.)
  for (const e of npc.list(instance)) if (npc.npcOf(e) === R('shore_crab')) npc.despawn(e);
  const seal = npc.spawn(instance, R('seal_stone'), { x: 20, y: 32, floor: 0 });
  if (seal === null) throw new Error('no room');
  world.server.modules.use('stats').set(seal, 'health', 1);
  expect(await ann.moveTo(21, 33)).toEqual({ ok: true });
  barrows.set(instance, 10);
  await ann.intent('combat:target', { entity: seal });
  await ann.waitFor(() => npc.state(seal) === 'dead' || npc.state(seal) === undefined, { what: 'the seal to break', timeoutTicks: 100 });
  expect(barrows.wake(instance)).toBe(14);
  barrows.set(instance, 99);
  await pickUp(world, ann, R('gull_brooch'));
  expect(barrows.wake(instance)).toBe(100);
});

scenario('a relic dropped and picked up again adds no second +2 (R32)', async (t) => {
  const { world, barrows, ann, instance } = await inBarrow(t);
  barrows.set(instance, 10);
  await pickUp(world, ann, R('drowned_cup'));
  expect(barrows.wake(instance)).toBe(12);
  const bag = await ann.intent('inventory:drop', { bag: 0 });
  expect(bag.ok).toBe(true);
  await world.advance({ ticks: 1 });
  const ground = instance.entities.with(GroundItem).find((e) => instance.entities.get(e, GroundItem)?.item === R('drowned_cup'));
  if (ground === undefined) throw new Error('nothing on the ground');
  expect((await ann.intent('inventory:pickUp', { entity: ground })).ok).toBe(true);
  expect(barrows.wake(instance)).toBe(12);
});

scenario('stages are announced once each, in order, and never fall (R33)', async (t) => {
  const { world, barrows, ann, instance } = await inBarrow(t);
  const lines = () => ann.heard().map((l) => l.text);
  expect(world.command('barrows:wake ann 30').ok).toBe(true);
  expect(barrows.stage(instance)).toBe(1);
  world.command('barrows:wake ann 80'); // skips past Waking: both lines, in order
  await world.advance({ ticks: 1 });
  world.command('barrows:wake ann 10');
  expect(barrows.wake(instance)).toBe(10);
  expect(barrows.stage(instance)).toBe(3);
  world.command('barrows:wake ann 77');
  await world.advance({ ticks: 1 });
  const stageLines = lines().filter((l) => /stirs|waking|has risen|Wrath/.test(l));
  expect(stageLines).toEqual([
    'The barrow stirs. Something below has heard you.',
    'The barrow is waking. The dead are getting up.',
    'The barrow has risen. Its guardian walks.',
  ]);
  const stingers = ann.events().filter((e) => e.name === 'barrows:stage');
  expect(stingers.map((e) => (e.data as { name: string }).name)).toEqual(['Stirring', 'Waking', 'Risen']);
});

scenario('a released instance takes its Wake with it; a fresh one starts at 0 (R31)', async (t) => {
  const { world, barrows, ann, instance } = await inBarrow(t);
  barrows.set(instance, 40);
  const first = instanceKey(world, ann);
  // Leave by the mouth, wait out the 5 minutes, come back.
  await ann.intent('core:moveTo', { x: 24, y: 38, floor: 0 });
  await ann.waitFor(() => ann.mapId() === 'barrowtakers:downs', { what: 'the Downs', timeoutTicks: 100 });
  await world.advance({ seconds: 310 });
  expect(world.server.world.instances.list().some((i) => i.key === instance.key)).toBe(false);
  await enterBrinebarrow(world, ann);
  const again = world.server.world.instanceOf(ann.self().id as EntityId) as MapInstance;
  expect(again).not.toBe(instance); // a new copy (it may reuse the key)
  expect(again.key).toBe(first);
  expect(barrows.wake(again)).toBeLessThanOrEqual(1);
  expect(barrows.stage(again)).toBe(0);
});

scenario('a live edit of a barrow\'s property reaches the copies already open (#219)', async (t) => {
  const { barrows, instance } = await inBarrow(t);
  const before = barrows.barrow(instance);
  expect(before?.tier).toBe(1);
  expect(barrows.barrow(instance)).toBe(before); // parsed once
  // As the engine's hot reload does: the map gets new settings, and its open copies keep running.
  const meta = instance.map.meta;
  instance.map.meta = { ...meta, properties: { ...meta.properties, barrow: { ...(meta.properties.barrow as object), tier: 2 } } };
  expect(barrows.barrow(instance)?.tier).toBe(2);
});
