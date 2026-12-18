import { fileURLToPath } from 'node:url';
import type {} from '@flagstone-engine/flags/shared';
import { Bag } from '@flagstone-engine/inventory/shared';
import type {} from '@flagstone-engine/quests/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { CIRCLES, HESSEL, QUENNELL, REEVE, TALLOW } from '../map-scripts/marrowby.ts';
import { answer, enterBrinebarrow, pickUp, talkTo } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

scenario('a taker earns the charter, makes the first lift and learns both ways to be rid, in order (q_charter, q_first_lift, q_two_ways)', async (t) => {
  const world = await t.startGame(game);
  const quests = world.server.modules.use('quests');
  const flags = world.server.modules.use('flags');
  const inventory = world.server.modules.use('inventory');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  const state = (q: string) => quests.state(id, R(q));

  // The charter: the Reeve, the three of the trade, the Reeve again.
  await talkTo(world, ann, R('reeve_hasket'), REEVE);
  await answer(world, ann, 'The Spade');
  await answer(world, ann, 'Yes. The Spade.');
  await answer(world, ann, 'Continue');
  await answer(world, ann, 'I want to be a taker');
  expect(state('q_charter')).toBe('active');
  expect(quests.canStart(id, R('q_first_lift')).ok).toBe(false);
  for (const [npc, at] of [['mother_hessel', HESSEL], ['corvin_tallow', TALLOW], ['ilberd_quennell', QUENNELL]] as const) {
    await talkTo(world, ann, R(npc), at);
    await ann.intent('dialogue:close', {});
  }
  await talkTo(world, ann, R('reeve_hasket'), REEVE);
  expect(state('q_charter')).toBe('done');
  expect(flags.get(id, 'charter_tier')).toBe(1);
  expect(inventory.currency(id)).toBe(40); // 20 with the calling's kit, 20 for the charter

  // First lift: three relics out of Brinebarrow by the mouth.
  await answer(world, ann, 'Continue');
  await answer(world, ann, 'Is there a barrow for me?');
  expect(state('q_first_lift')).toBe('active');
  await enterBrinebarrow(world, ann);
  for (const r of ['gull_brooch', 'drowned_cup', 'brine_torc']) await pickUp(world, ann, R(r));
  await ann.intent('core:moveTo', { x: 24, y: 38, floor: 0 });
  await ann.waitFor(() => ann.mapId() === R('downs'), { what: 'out by the mouth' });
  await world.advance({ ticks: 2 });
  expect(quests.objectives(id, R('q_first_lift'))[0]?.text).toBe('Talk to Reeve Hasket'); // stage 2
  await talkTo(world, ann, R('reeve_hasket'), REEVE);
  expect(state('q_first_lift')).toBe('done');
  await ann.intent('dialogue:close', {});

  // Two ways: sell one to Tallow, cleanse one at the Saltwell, tell Hessel.
  await talkTo(world, ann, R('mother_hessel'), HESSEL);
  await answer(world, ann, 'Is there anything you need?');
  expect(state('q_two_ways')).toBe('active');
  await talkTo(world, ann, R('corvin_tallow'), TALLOW);
  await answer(world, ann, "Show me what you'd pay");
  const slotOf = (item: string) => world.server.world.instanceOf(id)?.entities.get(id, Bag)?.slots.findIndex((s) => s?.item === item) ?? -1;
  expect((await ann.intent('shops:sell', { slot: slotOf(R('gull_brooch')) })).ok).toBe(true);
  await talkTo(world, ann, R('mother_hessel'), HESSEL);
  await answer(world, ann, 'I have something to put down');
  expect((await ann.intent('curses:cleanse', { slot: slotOf(R('drowned_cup')) })).ok).toBe(true);
  const [circle] = CIRCLES;
  if (circle === undefined) throw new Error('no circles');
  expect(await ann.moveTo(circle.x, circle.y)).toEqual({ ok: true });
  await world.advance({ seconds: 10.5 });
  expect(inventory.count(id, R('drowned_cup_clean'))).toBe(1);
  await talkTo(world, ann, R('mother_hessel'), HESSEL);
  expect(state('q_two_ways')).toBe('done');
  expect(inventory.count(id, R('tonic_small'))).toBe(3);
  expect(Object.keys(quests.log(id).done).sort()).toEqual([R('q_charter'), R('q_first_lift'), R('q_two_ways')]);
});

scenario('a taker who dies in Brinebarrow carries nothing out for First Lift', async (t) => {
  const world = await t.startGame(game);
  const quests = world.server.modules.use('quests');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  quests.start(id, R('q_charter'));
  world.server.modules.use('flags').set(id, 'charter_tier', 1);
  for (const npc of ['mother_hessel', 'corvin_tallow', 'ilberd_quennell', 'reeve_hasket']) quests.progress(id, 'talk', R(npc));
  expect(quests.complete(id, R('q_charter')).ok).toBe(true);
  expect(quests.start(id, R('q_first_lift')).ok).toBe(true);
  await enterBrinebarrow(world, ann);
  for (const r of ['gull_brooch', 'drowned_cup', 'brine_torc']) await pickUp(world, ann, R(r));
  world.command('stats:set ann health 0');
  await ann.waitFor(() => ann.mapId() === R('marrowby'), { what: 'the Lychgate', timeoutTicks: 200 });
  expect(quests.objectives(id, R('q_first_lift'))[0]?.current ?? 0).toBe(0);
});
