import { fileURLToPath } from 'node:url';
import { GroundItem } from '@flagstone-engine/inventory/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { Position } from '@flagstone-engine/sim';
import type {} from '@flagstone-engine/stats/shared';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { enterBrinebarrow, party } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

scenario("a taker who dies in a barrow drops every relic on the death tile, owned by the party, and nothing else (R38, R4)", async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const stats = world.server.modules.use('stats');
  const [ann, bob] = await world.bots('ann', 'bob');
  await party(world, ann, bob);
  await enterBrinebarrow(world, ann);
  await enterBrinebarrow(world, bob);
  const id = ann.self().id as EntityId;
  const instance = world.server.world.instanceOf(id);
  if (instance === undefined) throw new Error('no instance');
  for (const r of ['gull_brooch', 'brine_torc', 'drowned_cup']) inventory.give(id, R(r), 1);
  inventory.give(id, R('tonic_small'), 1);
  world.command('teleport ann 26 34 0'); // a walk there can be cut short by a crab
  await world.advance({ ticks: 2 });
  expect(world.server.world.instanceOf(id)).toBe(instance);
  const tile = { ...instance.entities.get(id, Position) }; // where she dies
  stats.set(id, 'ward', 77);
  world.command('stats:set ann health 0');
  await world.advance({ ticks: 1 });
  const ground = instance.entities
    .with(GroundItem)
    .map((e) => ({ e, g: instance.entities.get(e, GroundItem) }))
    .filter(({ g }) => g?.item?.startsWith('barrowtakers:') === true);
  expect(ground.map(({ g }) => g?.item).sort()).toEqual([R('brine_torc'), R('drowned_cup'), R('gull_brooch')]);
  for (const { e, g } of ground) {
    expect(instance.entities.get(e, Position)).toMatchObject({ x: tile.x, y: tile.y, floor: tile.floor ?? 0 });
    expect([...(g?.owners ?? [])].sort()).toEqual(['ann', 'bob']);
    expect(g?.leftMs).toBe(600_000);
  }
  expect(inventory.count(id, R('tonic_small'))).toBe(1);
  // R4: back at the Lychgate after 5 s, Ward as it was.
  await ann.waitFor(() => ann.mapId() === 'barrowtakers:marrowby', { what: 'the Lychgate', timeoutTicks: 200 });
  expect(stats.resource(ann.self().id as EntityId, 'ward')?.current).toBe(77);
  // A party member picks them up.
  expect(await bob.moveTo(tile.x ?? 26, tile.y ?? 34)).toEqual({ ok: true });
  for (const { e } of ground) expect((await bob.intent('inventory:pickUp', { entity: e })).ok).toBe(true);
  expect(inventory.count(bob.self().id as EntityId, R('gull_brooch'))).toBe(1);
});

scenario('dying with several relics says where they are, and no curse "settles" on the dead (R38, R44)', async (t) => {
  const world = await t.startGame(game);
  const ann = await world.bot('ann');
  await enterBrinebarrow(world, ann);
  const id = ann.self().id as EntityId;
  for (const r of ['whalebone_comb', 'brine_torc', 'gull_brooch']) world.server.modules.use('inventory').give(id, R(r), 1);
  await world.advance({ ticks: 2 });
  const settled = () => ann.heard().filter((l) => l.text.includes('settles on you')).length;
  expect(settled()).toBe(3);
  world.command('stats:set ann health 0');
  await ann.waitFor(() => ann.mapId() === 'barrowtakers:marrowby', { what: 'the Lychgate', timeoutTicks: 200 });
  expect(settled()).toBe(3);
  expect(ann.heard().filter((l) => l.text.includes('your relics lie where you fell'))).toHaveLength(1);
});

scenario('the Ward bar drops its cursed weight while the taker lies dead, not only at the Lychgate (R38)', async (t) => {
  const world = await t.startGame(game);
  const ann = await world.bot('ann');
  await enterBrinebarrow(world, ann);
  const id = ann.self().id as EntityId;
  const shown = () => ann.events().filter((e) => e.name === 'curses:ward').at(-1)?.data;
  world.server.modules.use('inventory').give(id, R('drowned_cup'), 1);
  await world.advance({ seconds: 1 });
  expect(shown()).toMatchObject({ weight: 1 });
  world.command('stats:set ann health 0');
  await world.advance({ seconds: 2 }); // still dead in the barrow: the Lychgate takes 5 s
  expect(ann.mapId()).toBe('barrowtakers:brinebarrow');
  expect(shown()).toMatchObject({ weight: 0 });
});
