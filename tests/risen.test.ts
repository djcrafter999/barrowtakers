import { fileURLToPath } from 'node:url';
import type { Bot } from '@flagstone-engine/bots';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import type { TestWorld } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { REEVE } from '../map-scripts/marrowby.ts';
import { answer, enterBrinebarrow, finishQuest, pickUp, talkTo } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;
const BOUNTY = R('q_hush_bounty');

/** Into Brinebarrow, the Wake set, a relic picked up, and out by the mouth. */
async function run(world: TestWorld, bot: Bot, wake: number) {
  await enterBrinebarrow(world, bot);
  expect(world.command(`barrows:wake ${bot.self().name} ${wake}`).ok).toBe(true);
  await world.advance({ ticks: 2 });
  await pickUp(world, bot, R('gull_brooch'));
  await bot.intent('core:moveTo', { x: 24, y: 38, floor: 0 }); // the mouth portal stops the walk
  await bot.waitFor(() => bot.mapId() === R('downs'), { what: 'the Downs' });
  await world.advance({ seconds: 1 });
}

scenario('Risen and Back: a relic carried out of a barrow that reached Risen completes it; one that reached only Waking does not', async (t) => {
  const world = await t.startGame(game);
  const stats = world.server.modules.use('stats');
  const quests = world.server.modules.use('quests');
  const ann = await world.bot('ann');
  const a = ann.self().id as EntityId;
  world.server.modules.use('callings').choose(a, 'spade');
  stats.addModifier(a, { source: 'test', target: 'health', add: 100_000 });
  stats.addModifier(a, { source: 'test', target: 'defense', add: 1_000 });
  stats.restore(a);
  finishQuest(world, a, R('q_reed_queen'));
  await talkTo(world, ann, R('reeve_hasket'), REEVE);
  await answer(world, ann, 'Any work for a taker who stays late?');
  expect(quests.state(a, BOUNTY)).toBe('active');
  const step = () => quests.objectives(ann.self().id as EntityId, BOUNTY).map((o) => `${o.text} ${o.current}/${o.needed}`);

  await run(world, ann, 60); // Waking
  expect(step()).toEqual(['Relic carried out of a Risen barrow 0/1']);
  await run(world, ann, 80); // Risen
  expect(step()).toEqual(['Talk to Reeve Hasket 0/1']);

  const groats = world.server.modules.use('inventory').currency(ann.self().id as EntityId);
  await talkTo(world, ann, R('reeve_hasket'), REEVE);
  expect(quests.state(ann.self().id as EntityId, BOUNTY)).toBe('done');
  expect(world.server.modules.use('inventory').currency(ann.self().id as EntityId)).toBe(groats + 50);
});
