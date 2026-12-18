import { fileURLToPath } from 'node:url';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { enterBrinebarrow, instanceKey, party } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));

scenario('a party shares one Brinebarrow; another taker gets their own (R31)', async (t) => {
  const world = await t.startGame(game);
  const [ann, bob, cat] = await world.bots('ann', 'bob', 'cat');
  await party(world, ann, bob);
  for (const b of [ann, bob, cat]) await enterBrinebarrow(world, b);
  expect(ann.self()).toMatchObject({ x: 24, y: 36 });
  const a = instanceKey(world, ann);
  expect(a).toBeDefined();
  expect(instanceKey(world, bob)).toBe(a);
  expect(instanceKey(world, cat)).not.toBe(a);
});
