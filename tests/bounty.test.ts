import { fileURLToPath } from 'node:url';
import { OpenDialogue } from '@flagstone-engine/dialogue/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { Position } from '@flagstone-engine/sim';
import type { MapInstance } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { REEVE } from '../map-scripts/marrowby.ts';
import { answer, finishQuest, talkTo } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;
const BOUNTY = R('q_claimant_bounty');
const ASK = 'Any bounties on Claimants?';

scenario("a bystander who helps kill another taker's Claimant earns the bounty, its carrier does not, and it comes again after an hour (R21)", async (t) => {
  const world = await t.startGame(game);
  const stats = world.server.modules.use('stats');
  const quests = world.server.modules.use('quests');
  const curses = world.server.modules.use('curses');
  const inventory = world.server.modules.use('inventory');
  const ann = await world.bot('ann');
  const bob = await world.bot('bob');
  const a = ann.self().id as EntityId;
  const b = bob.self().id as EntityId;
  for (const id of [a, b]) {
    world.server.modules.use('callings').choose(id, 'spade');
    stats.addModifier(id, { source: 'test', target: 'health', add: 5000 });
    stats.restore(id);
  }
  for (const id of [a, b]) finishQuest(world, id, R('q_the_claim'));
  // Both take the bounty from the Reeve.
  for (const bot of [ann, bob]) {
    await talkTo(world, bot, R('reeve_hasket'), REEVE);
    await answer(world, bot, ASK);
    expect(quests.state(bot.self().id as EntityId, BOUNTY)).toBe('active');
  }

  // Ann's Ward breaks; both strike her Claimant until it dies.
  inventory.give(a, R('gull_brooch'), 1);
  world.command('teleport ann 30 30');
  await world.advance({ seconds: 1.1 });
  expect(world.command('curses:claim ann').ok).toBe(true);
  const c = curses.claimant(a) as EntityId;
  const instance = world.server.world.instanceOf(c) as MapInstance;
  const p = instance.entities.get(c, Position);
  const tile = p === undefined ? null : instance.findFreeTile({ x: p.x, y: p.y + 1, floor: p.floor });
  if (tile === null) throw new Error('no room');
  world.command(`teleport bob ${tile.x} ${tile.y}`);
  await world.advance({ ticks: 2 });
  expect((await bob.intent('combat:target', { entity: c })).ok).toBe(true);
  expect((await ann.intent('combat:target', { entity: c })).ok).toBe(true);
  await world.advance({ seconds: 3 });
  stats.set(c, 'health', 1);
  await bob.waitFor(() => !curses.claimed(a), { what: 'the Claimant to die', timeoutTicks: 200 });
  await world.advance({ ticks: 2 });
  // Bob is on to "tell the Reeve"; Ann, the carrier, still has the Claimant to help with.
  expect(quests.objectives(b, BOUNTY).map((o) => o.text)).toEqual(['Talk to Reeve Hasket']);
  expect(quests.objectives(a, BOUNTY)).toEqual([{ text: "Another taker's Claimant put down", current: 0, needed: 1, done: false }]);

  // Bob hands it in: 40 groats, a grave-salt, 100 XP x level.
  const groats = inventory.currency(b);
  const level = stats.level(b);
  const xp = stats.xp(b);
  await talkTo(world, bob, R('reeve_hasket'), REEVE);
  expect(quests.state(b, BOUNTY)).toBe('done');
  expect(inventory.currency(b)).toBe(groats + 40);
  expect(inventory.count(b, R('grave_salt'))).toBeGreaterThanOrEqual(1);
  if (stats.level(b) === level) expect(stats.xp(b)).toBe(xp + 100 * level);
  await answer(world, bob, 'Continue');

  // Not again within the hour; again after it.
  const offered = () => {
    const open = world.server.world.instanceOf(b)?.entities.get(b, OpenDialogue);
    return (open?.choices ?? []).includes(ASK);
  };
  expect(offered()).toBe(false);
  await world.advance({ ms: 3_600_000 });
  await talkTo(world, bob, R('reeve_hasket'), REEVE);
  expect(offered()).toBe(true);
}, 120_000); // simulates an hour of server time: under 30 s alone, past it on a busy CI runner
