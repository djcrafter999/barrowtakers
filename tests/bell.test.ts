import { fileURLToPath } from 'node:url';
import type { EntityId } from '@flagstone-engine/schema';
import type { MapInstance } from '@flagstone-engine/sim';
import type {} from '@flagstone-engine/skills/shared';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import type {} from '../modules/callings/shared.ts';
import { enterBrinebarrow, party } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

scenario('Hush lowers Wake by 8 in a barrow, not below 0, and in town fails without spending anything (R36)', async (t) => {
  const world = await t.startGame(game);
  const stats = world.server.modules.use('stats');
  const barrows = world.server.modules.use('barrows');
  const ann = await world.bot('ann');
  const bob = await world.bot('bob');
  for (const b of [ann, bob]) {
    const id = b.self().id as EntityId;
    world.server.modules.use('callings').choose(id, 'bell');
    while (stats.level(id) < 6) stats.addXp(id, stats.xpToNext(stats.level(id)));
  }
  await world.advance({ ticks: 1 });
  const id = ann.self().id as EntityId;
  const focus = () => stats.resource(id, 'focus')?.current ?? 0;

  // In town: refused at once with the line, no focus, no cooldown.
  const full = focus();
  const refusals = world.server.modules.use('skills').skill(R('hush'))?.refusals;
  expect(await ann.intent('skills:use', { skill: R('hush') })).toEqual({ ok: false, code: 'nothing_to_hush' });
  expect(refusals?.['nothing_to_hush']).toBe('There is nothing here to hush.'); // what the client shows for that code
  await world.advance({ seconds: 1.6 });
  expect(focus()).toBe(full);

  // In Brinebarrow: Wake 20 becomes 12 (or 13 if the 24 s rise came during the cast).
  await party(world, ann, bob);
  await enterBrinebarrow(world, ann);
  await enterBrinebarrow(world, bob);
  const instance = world.server.world.instanceOf(id) as MapInstance;
  barrows.set(instance, 20);
  await world.advance({ seconds: 1 });
  expect(await ann.intent('skills:use', { skill: R('hush') })).toEqual({ ok: true });
  await world.advance({ seconds: 1.6 });
  expect([12, 13]).toContain(barrows.wake(instance));
  expect(focus()).toBe(full - 20);
  expect(barrows.stage(instance)).toBe(0);

  // Straight away again: the bell is still ringing; nothing happens.
  const wake = barrows.wake(instance);
  await world.advance({ seconds: 1 });
  expect(await ann.intent('skills:use', { skill: R('hush') })).toEqual({ ok: false, code: 'cooldown' });
  expect(refusals?.['cooldown']).toMatch(/^Your bell is still ringing/);
  await world.advance({ seconds: 1.6 });
  expect(barrows.wake(instance)).toBe(wake);

  // Bob's Hush at Wake 5 stops at 0.
  barrows.set(instance, 5);
  expect(await bob.intent('skills:use', { skill: R('hush') })).toEqual({ ok: true });
  await world.advance({ seconds: 1.6 });
  expect(barrows.wake(instance)).toBe(0);
});

scenario('Passing Bell gives +10 Ward to the allies within 3 tiles, not above their maximum', async (t) => {
  const world = await t.startGame(game);
  const stats = world.server.modules.use('stats');
  const [ann, bob, cat, dan] = await Promise.all(['ann', 'bob', 'cat', 'dan'].map((n) => world.bot(n)));
  const id = (b: typeof ann) => b.self().id as EntityId;
  world.server.modules.use('callings').choose(id(ann), 'bell');
  while (stats.level(id(ann)) < 10) stats.addXp(id(ann), stats.xpToNext(stats.level(id(ann))));
  await world.advance({ ticks: 1 });
  // Ann at (20,30); Bob 2 tiles away, Cat 3, Dan 5 (out of reach).
  for (const [b, x] of [[ann, 20], [bob, 22], [cat, 23], [dan, 25]] as const) world.command(`teleport ${b.self().name} ${x} 30`);
  await world.advance({ ticks: 3 });
  world.command('stats:set bob ward 50');
  world.command('stats:set cat ward 105'); // max 110
  world.command('stats:set dan ward 50');
  const ward = (b: typeof ann) => stats.resource(id(b), 'ward')?.current;
  const max = (b: typeof ann) => stats.resource(id(b), 'ward')?.max;
  expect(await ann.intent('skills:use', { skill: R('passing_bell') })).toEqual({ ok: true });
  await world.advance({ seconds: 2.2 });
  expect(ward(bob)).toBe(60);
  expect(ward(cat)).toBe(max(cat));
  expect(ward(dan)).toBe(50);
  expect(ward(ann)).toBe(max(ann));
});
