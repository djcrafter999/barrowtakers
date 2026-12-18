import { fileURLToPath } from 'node:url';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { GESSOP, QUENNELL } from '../map-scripts/marrowby.ts';
import { answer, finishQuest, openShopOf, sell, talkTo } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;
const CLEAN = ['gull_brooch', 'brine_torc', 'whalebone_comb', 'drowned_cup', 'sea_glass_eye', 'reed_circlet'];

scenario("Quennell's Catalogue: one clean relic of each family sold to him completes it and sets six cat_ flags", async (t) => {
  const world = await t.startGame(game);
  const quests = world.server.modules.use('quests');
  const flags = world.server.modules.use('flags');
  const inventory = world.server.modules.use('inventory');
  const ann = await world.bot('ann');
  const a = ann.self().id as EntityId;
  finishQuest(world, a, R('q_two_ways'));
  await talkTo(world, ann, R('ilberd_quennell'), QUENNELL);
  await answer(world, ann, 'What are you writing?');
  expect(quests.state(a, R('q_catalogue'))).toBe('active');

  for (const r of CLEAN) inventory.give(a, R(`${r}_clean`), 1);
  inventory.give(a, R('gull_brooch_clean'), 1); // a second Leaden counts nothing more
  await openShopOf(world, ann, R('ilberd_quennell'), QUENNELL);
  for (const r of CLEAN.slice(0, 5)) expect(await sell(world, ann, R(`${r}_clean`))).toHaveProperty('paid');
  expect(await sell(world, ann, R('gull_brooch_clean'))).toHaveProperty('paid');
  expect(quests.objectives(a, R('q_catalogue')).filter((o) => !o.done).map((o) => o.text)).toEqual(['Cleansed Whispering relic sold']);
  expect(await sell(world, ann, R('reed_circlet_clean'))).toHaveProperty('paid');
  expect(quests.objectives(a, R('q_catalogue')).map((o) => o.text)).toEqual(['Talk to Ilberd Quennell']);
  for (const r of CLEAN) expect([r, flags.get(a, `cat_${r}`)]).toEqual([r, 1]);
  expect(Object.keys(flags.all(a, 'cat_'))).toHaveLength(6);

  const groats = inventory.currency(a);
  await talkTo(world, ann, R('ilberd_quennell'), QUENNELL);
  expect(quests.state(a, R('q_catalogue'))).toBe('done');
  expect(inventory.currency(a)).toBe(groats + 300);
});

scenario('Salt for Salt: three grave-salts to Nan Gessop for a Blind Eye', async (t) => {
  const world = await t.startGame(game);
  const quests = world.server.modules.use('quests');
  const inventory = world.server.modules.use('inventory');
  const ann = await world.bot('ann');
  const a = ann.self().id as EntityId;
  finishQuest(world, a, R('q_the_claim'));
  await talkTo(world, ann, R('nan_gessop'), GESSOP);
  await answer(world, ann, 'You look like you want something.');
  expect(quests.state(a, R('q_gessops_salt'))).toBe('active');
  const had = inventory.count(a, R('grave_salt')); // earlier quests' rewards
  inventory.give(a, R('grave_salt'), 3);
  await world.advance({ ticks: 1 });
  await talkTo(world, ann, R('nan_gessop'), GESSOP);
  expect(quests.state(a, R('q_gessops_salt'))).toBe('done');
  expect(inventory.count(a, R('grave_salt'))).toBe(had);
  expect(inventory.count(a, R('blind_eye'))).toBe(1);
});
