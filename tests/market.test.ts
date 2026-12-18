import { fileURLToPath } from 'node:url';
import { OpenDialogue } from '@flagstone-engine/dialogue/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { QUENNELL } from '../map-scripts/marrowby.ts';
import { answer, openShopOf, sell, talkTo } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;
/** One clean relic of each family (the Brinebarrow five and Reedbarrow's Whispering circlet). */
const CLEAN = {
  leaden: 'gull_brooch_clean',
  brine: 'brine_torc_clean',
  gnawing: 'whalebone_comb_clean',
  feeble: 'drowned_cup_clean',
  wightsworn: 'sea_glass_eye_clean',
  whispering: 'reed_circlet_clean',
} as const;
const NEW_DAY = /^A new market day\./;

scenario('a market day commissions two different families, keeps them over a restart, announces once, and pays 150% only on a commissioned clean sale (R26)', async (t) => {
  const world = await t.startGame(game, { seed: 3 });
  let curses = world.server.modules.use('curses');
  const ann = await world.bot('ann');
  await world.advance({ seconds: 2 });
  const today = curses.market();
  expect(today.day).toBe(1);
  expect(today.families).toHaveLength(2);
  expect(new Set(today.families).size).toBe(2);

  // A new day comes after 2 hours of server time, announced to everyone once.
  world.command('curses:market roll');
  await world.advance({ ticks: 1 });
  const day2 = curses.market();
  expect(day2.day).toBe(2);
  expect(new Set(day2.families).size).toBe(2);
  expect(ann.heard().filter((l) => NEW_DAY.test(l.text))).toHaveLength(1);
  await world.advance({ seconds: 60 });
  const left = curses.market().leftMs;
  expect(left).toBeLessThanOrEqual(2 * 3600_000 - 60_000);

  // Kept across a restart, with the time already spent, and no new announcement.
  world.restart();
  curses = world.server.modules.use('curses');
  const bob = await world.bot('bob');
  await world.advance({ seconds: 2 });
  expect(curses.market().day).toBe(2);
  expect(curses.market().families).toEqual(day2.families);
  expect(curses.market().leftMs).toBeLessThan(2 * 3600_000 - 30_000);
  expect(bob.heard().filter((l) => NEW_DAY.test(l.text))).toHaveLength(0);
  expect(world.command('curses:commissions').output).toMatch(/^Market day 2: Quennell's patrons want \w+ and \w+\. The day turns in /);

  // Quennell pays full value, and half again for a commissioned family.
  const b = bob.self().id as EntityId;
  const inventory = world.server.modules.use('inventory');
  const [wanted] = day2.families;
  const other = (Object.keys(CLEAN) as (keyof typeof CLEAN)[]).find((f) => !day2.families.includes(f));
  if (wanted === undefined || other === undefined) throw new Error('no families');
  inventory.give(b, R(CLEAN[wanted]), 1);
  inventory.give(b, R(CLEAN[other]), 1);
  await openShopOf(world, bob, R('ilberd_quennell'), QUENNELL);
  const value = (id: string) => inventory.item(R(id))?.value ?? 0;
  expect(await sell(world, bob, R(CLEAN[wanted]))).toEqual({ paid: value(CLEAN[wanted]) + Math.floor(value(CLEAN[wanted]) * 0.5) });
  expect(await sell(world, bob, R(CLEAN[other]))).toEqual({ paid: value(CLEAN[other]) });

  // A full day of server time turns the market by itself.
  await world.advance({ ms: curses.market().leftMs + 1000 });
  expect(curses.market().day).toBe(3);
  expect(bob.heard().filter((l) => NEW_DAY.test(l.text))).toHaveLength(1);
}, 120_000); // simulates two hours of server time: about 20 s alone, past 30 s on a busy CI runner

scenario("Quennell's dialogue names today's commissions", async (t) => {
  const world = await t.startGame(game);
  const curses = world.server.modules.use('curses');
  const ann = await world.bot('ann');
  await world.advance({ ticks: 2 });
  await talkTo(world, ann, R('ilberd_quennell'), QUENNELL);
  await answer(world, ann, 'What are your patrons after');
  await answer(world, ann, 'Continue');
  const a = ann.self().id as EntityId;
  const open = world.server.world.instanceOf(a)?.entities.get(a, OpenDialogue);
  const [f1, f2] = curses.market().families.map((f) => f.charAt(0).toUpperCase() + f.slice(1));
  const text = open?.text ?? '';
  expect(text).toContain(f1);
  expect(text).toContain(f2);
});
