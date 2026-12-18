import { fileURLToPath } from 'node:url';
import type {} from '@flagstone-engine/inventory/shared';
import type { EntityId } from '@flagstone-engine/schema';
import type {} from '@flagstone-engine/stats/shared';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;
const WARNING = 'Your Ward is thin. Something has noticed.';

scenario('weight 6 drains 1 Ward per 20 s; nothing cursed regains 1 per 6 s, 1 per s on the Saltwell (R16, R17)', async (t) => {
  const world = await t.startGame(game);
  const stats = world.server.modules.use('stats');
  const inventory = world.server.modules.use('inventory');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  const ward = () => stats.resource(id, 'ward')?.current ?? Number.NaN;
  expect(ward()).toBe(110);
  for (const r of ['brine_torc', 'gull_brooch', 'whalebone_comb', 'drowned_cup', 'sea_glass_eye']) inventory.give(id, R(r), 1);
  inventory.give(id, R('brine_torc'), 1);
  expect(world.server.modules.use('curses').weight(id)).toBe(6);
  await world.advance({ seconds: 60 });
  expect(ward()).toBe(107);
  // Never regenerates while carrying, even on the Saltwell.
  world.command('teleport ann 15 42');
  await world.advance({ seconds: 20 });
  expect(ward()).toBe(106);
  // Rid of them: 1 a second on the chapel floor...
  for (const r of ['brine_torc', 'gull_brooch', 'whalebone_comb', 'drowned_cup', 'sea_glass_eye', 'brine_torc']) inventory.take(id, R(r), 1);
  await world.advance({ seconds: 10 });
  expect(ward()).toBe(110); // capped at max
  stats.set(id, 'ward', 50);
  await world.advance({ seconds: 10 });
  expect(ward()).toBe(60);
  // ...and 1 per 6 s anywhere else.
  world.command('teleport ann 30 27');
  await world.advance({ seconds: 1 });
  stats.set(id, 'ward', 50);
  await world.advance({ seconds: 60 });
  expect(ward()).toBe(60);
});

scenario('Ward does not drain while the taker is logged out (R16)', async (t) => {
  const world = await t.startGame(game);
  const stats = world.server.modules.use('stats');
  const ann = await world.bot('ann');
  world.server.modules.use('inventory').give(ann.self().id as EntityId, R('hrothmund_helm'), 1); // weight 3
  const before = stats.resource(ann.self().id as EntityId, 'ward')?.current;
  ann.close();
  await world.advance({ seconds: 120 });
  const back = await world.bot('ann');
  const after = stats.resource(back.self().id as EntityId, 'ward')?.current;
  expect(after).toBe(before);
  await world.advance({ seconds: 40 });
  expect(stats.resource(back.self().id as EntityId, 'ward')?.current).toBe((after ?? 0) - 1);
});

scenario('the warning arrives once per crossing to 30 or below (R18)', async (t) => {
  const world = await t.startGame(game);
  const stats = world.server.modules.use('stats');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  world.server.modules.use('inventory').give(id, R('hrothmund_helm'), 20); // weight 60: 0.5 a second
  const warnings = () => ann.heard().filter((l) => l.text === WARNING).length;
  stats.set(id, 'ward', 33);
  await world.advance({ seconds: 4 });
  expect(stats.resource(id, 'ward')?.current).toBeLessThanOrEqual(31);
  expect(warnings()).toBe(0);
  await world.advance({ seconds: 4 });
  expect(warnings()).toBe(1);
  await world.advance({ seconds: 10 });
  expect(warnings()).toBe(1); // still thin: no second line
  stats.set(id, 'ward', 40);
  await world.advance({ seconds: 2 });
  expect(warnings()).toBe(1);
  await world.advance({ seconds: 20 });
  expect(warnings()).toBe(2);
});
