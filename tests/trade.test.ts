import { fileURLToPath } from 'node:url';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { stacks, trade } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;
const GNAWING = R('curse_gnawing');

scenario('curses follow a trade: within a tick the giver is clear and the taker carries both stacks and drains at weight 2 (R42)', async (t) => {
  const world = await t.startGame(game);
  const stats = world.server.modules.use('stats');
  const curses = world.server.modules.use('curses');
  const inventory = world.server.modules.use('inventory');
  const ann = await world.bot('ann');
  const bob = await world.bot('bob');
  const a = ann.self().id as EntityId;
  const b = bob.self().id as EntityId;
  for (const id of [a, b]) {
    stats.addModifier(id, { source: 'test', target: 'health', add: 5000 });
    stats.restore(id);
  }
  world.command('teleport ann 30 30');
  world.command('teleport bob 31 30');
  inventory.give(a, R('whalebone_comb'), 1);
  inventory.give(a, R('otter_pin'), 1);
  await world.advance({ seconds: 1.1 });
  expect(stacks(world, ann, GNAWING)).toBe(2);
  expect(curses.weight(a)).toBe(2);

  await trade(world, ann, bob, [R('whalebone_comb'), R('otter_pin')]);
  await world.advance({ ticks: 1 });
  expect(inventory.count(b, R('whalebone_comb')) + inventory.count(b, R('otter_pin'))).toBe(2);
  expect(stacks(world, ann, GNAWING)).toBe(0);
  expect(curses.weight(a)).toBe(0);
  expect(stacks(world, bob, GNAWING)).toBe(2);
  expect(curses.weight(b)).toBe(2);
  // R44 speaks on both sides.
  expect(ann.heard().some((l) => l.text === 'Gnawing lifts.')).toBe(true);
  expect(bob.heard().some((l) => l.text.endsWith('curse settles on you: Gnawing.'))).toBe(true);

  // Drain follows the relics: Bob loses 1 Ward per 60 s at weight 2 (R16), Ann none.
  const annWard = stats.resource(a, 'ward')?.current ?? 0;
  const bobWard = stats.resource(b, 'ward')?.current ?? 0;
  await world.advance({ seconds: 60 });
  expect(stats.resource(b, 'ward')?.current).toBe(bobWard - 1);
  expect(stats.resource(a, 'ward')?.current).toBeGreaterThanOrEqual(annWard);
});

scenario('a Claimant fades 3 s after its carrier trades away the last cursed relic (R21, R42)', async (t) => {
  const world = await t.startGame(game);
  const stats = world.server.modules.use('stats');
  const curses = world.server.modules.use('curses');
  const inventory = world.server.modules.use('inventory');
  const ann = await world.bot('ann');
  const bob = await world.bot('bob');
  const a = ann.self().id as EntityId;
  for (const id of [a, bob.self().id as EntityId]) {
    stats.addModifier(id, { source: 'test', target: 'health', add: 5000 });
    stats.restore(id);
  }
  world.command('teleport ann 30 30');
  world.command('teleport bob 31 30');
  inventory.give(a, R('gull_brooch'), 1);
  await world.advance({ seconds: 1.1 });
  expect(world.command('curses:claim ann').ok).toBe(true);
  await world.advance({ ticks: 1 });
  expect(curses.claimed(a)).toBe(true);

  await trade(world, ann, bob, [R('gull_brooch')]);
  await world.advance({ seconds: 2.5 });
  expect(curses.claimed(a)).toBe(true);
  await world.advance({ seconds: 1 });
  expect(curses.claimed(a)).toBe(false);
  expect(ann.heard().some((l) => l.text.includes('Claimant loses your scent'))).toBe(true);
  // Bob takes the relic, not the Claim: his Ward is whole, so nothing comes for him.
  expect(curses.claimed(bob.self().id as EntityId)).toBe(false);
});
