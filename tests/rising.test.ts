import { fileURLToPath } from 'node:url';
import type {} from '@flagstone-engine/npc/shared';
import type { EntityId } from '@flagstone-engine/schema';
import type { MapInstance } from '@flagstone-engine/sim';
import type {} from '@flagstone-engine/stats/shared';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import type {} from '../modules/barrows/shared.ts';
import { enterBrinebarrow } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));

/** A taker the dead cannot kill, standing in Brinebarrow, so the rising can be counted. */
async function unkillable(t: Parameters<Parameters<typeof scenario>[1]>[0]) {
  const world = await t.startGame(game, { seed: 5 });
  const stats = world.server.modules.use('stats');
  const ann = await world.bot('ann');
  await enterBrinebarrow(world, ann);
  const id = ann.self().id as EntityId;
  stats.addModifier(id, { source: 'test', target: 'health', add: 1_000_000 });
  stats.addModifier(id, { source: 'test', target: 'defense', add: 1_000 });
  stats.restore(id);
  const instance = world.server.world.instanceOf(id) as MapInstance;
  return { world, ann, instance, barrows: world.server.modules.use('barrows') };
}

scenario('Stirring raises 2 wights every 45 s up to 12; Waking 3 per 30 s up to 18; Risen 4 per 20 s up to 24 (R34)', async (t) => {
  const { world, instance, barrows } = await unkillable(t);
  const risen = () => barrows.risen(instance).length;
  // Time inside raises Wake too: hold it in the stage under test.
  const hold = async (wake: number, seconds: number) => {
    for (let left = seconds; left > 0; left -= 0.5) {
      barrows.set(instance, wake);
      await world.advance({ seconds: Math.min(0.5, left) });
    }
  };
  barrows.set(instance, 25);
  expect(risen()).toBe(2); // the first two as Stirring begins
  await hold(25, 44);
  expect(risen()).toBe(2);
  await hold(25, 1.5);
  expect(risen()).toBe(4);
  await hold(25, 45 * 5);
  expect(risen()).toBe(12);
  await hold(25, 90);
  expect(risen()).toBe(12); // the cap holds
  barrows.set(instance, 50);
  expect(risen()).toBe(15);
  await hold(50, 30.5);
  expect(risen()).toBe(18);
  await hold(50, 60);
  expect(risen()).toBe(18);
  barrows.set(instance, 75);
  expect(risen()).toBe(22);
  await hold(75, 20.5);
  expect(risen()).toBe(24);
});

scenario('the Salt Guardian appears once at 75 and never again (R34)', async (t) => {
  const { world, instance, barrows } = await unkillable(t);
  const npc = world.server.modules.use('npc');
  const guardians = () => npc.list(instance).filter((e) => npc.npcOf(e) === 'barrowtakers:salt_guardian');
  barrows.set(instance, 74);
  expect(guardians()).toHaveLength(0);
  barrows.set(instance, 75);
  expect(guardians()).toHaveLength(1);
  const [g] = guardians();
  if (g === undefined) throw new Error('no guardian');
  world.server.modules.use('stats').set(g, 'health', 0);
  await world.advance({ seconds: 5 });
  expect(guardians().filter((e) => npc.state(e) !== 'dead')).toHaveLength(0);
  barrows.set(instance, 99);
  barrows.set(instance, 100);
  await world.advance({ seconds: 5 });
  expect(guardians().filter((e) => npc.state(e) !== 'dead')).toHaveLength(0);
});
