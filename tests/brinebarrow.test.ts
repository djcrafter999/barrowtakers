import { fileURLToPath } from 'node:url';
import type { EntityId } from '@flagstone-engine/schema';
import { type MapInstance, Position } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import type {} from '@flagstone-engine/npc/shared';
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

scenario('one wight waits in the great hall and one by the stairs, too far apart to come together (R34, issue 231)', async (t) => {
  for (let seed = 1; seed <= 5; seed++) {
    const world = await t.startGame(game, { seed });
    const ann = await world.bot('ann');
    await enterBrinebarrow(world, ann);
    const instance = world.server.world.instanceOf(ann.self().id as EntityId) as MapInstance;
    const npc = world.server.modules.use('npc');
    const wights = npc
      .list(instance)
      .filter((e) => npc.npcOf(e) === 'barrowtakers:brine_wight')
      .map((e) => instance.entities.get(e, Position))
      .filter((p) => p !== undefined && p.floor === 0);
    const inside = (x0: number, y0: number, x1: number, y1: number) => wights.filter((p) => p !== undefined && p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1);
    expect(inside(14, 14, 34, 24), `great hall, seed ${seed}`).toHaveLength(1);
    expect(inside(18, 2, 30, 10), `north vault, seed ${seed}`).toHaveLength(1);
    expect(wights).toHaveLength(4); // the other two: one in each wing
  }
});
