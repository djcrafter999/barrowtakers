import { fileURLToPath } from 'node:url';
import type { Bot } from '@flagstone-engine/bots';
import { OpenDialogue } from '@flagstone-engine/dialogue/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { type ScenarioContext, scenario, type TestWorld } from '@flagstone-engine/testkit';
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

/** A market day's length: 2 hours of server time (R26). */
const DAY_MS = 2 * 3600_000;
/** What the game with seed 3 saves when its second market day begins, 2 seconds in. */
const DAY2 = { day: 2, families: ['gnawing', 'leaden'], elapsedMs: 0, clockMs: 2000 };
/** The same record once `ms` of the day has passed. */
const day2After = (ms: number) => ({ ...DAY2, elapsedMs: ms, clockMs: DAY2.clockMs + ms });
/** The market as saved: all that a restarted game knows of its market day. */
const saved = (world: TestWorld) => world.storage.kvGet('curses', 'market');
const newDays = (bot: Bot) => bot.heard().filter((l) => NEW_DAY.test(l.text));

/** A game two seconds into its first market day, with ann in it, turned to the second by command. */
async function secondDay(t: ScenarioContext) {
  const world = await t.startGame(game, { seed: 3 });
  const ann = await world.bot('ann');
  await world.advance({ seconds: 2 });
  const day1 = world.server.modules.use('curses').market();
  world.command('curses:market roll');
  return { world, ann, day1 };
}

scenario('a market day commissions two different families and announces them once (R26)', async (t) => {
  const { world, ann, day1 } = await secondDay(t);
  const curses = world.server.modules.use('curses');
  expect(day1.day).toBe(1);
  expect(day1.families).toHaveLength(2);
  expect(new Set(day1.families).size).toBe(2);

  // A new day comes after 2 hours of server time, announced to everyone once.
  expect(saved(world)).toEqual(DAY2); // where the first leg of the full day, below, starts
  await world.advance({ ticks: 1 });
  const day2 = curses.market();
  expect(day2.day).toBe(2);
  expect(new Set(day2.families).size).toBe(2);
  expect(newDays(ann)).toHaveLength(1);
  await world.advance({ seconds: 60 });
  expect(curses.market().leftMs).toBeLessThanOrEqual(DAY_MS - 60_000);
});

scenario('a restart keeps the market day, its families and the time already spent, and announces nothing (R26)', async (t) => {
  const { world } = await secondDay(t);
  const day2 = world.server.modules.use('curses').market();
  await world.advance({ seconds: 60 });

  world.restart();
  const curses = world.server.modules.use('curses');
  const bob = await world.bot('bob');
  await world.advance({ seconds: 2 });
  expect(curses.market().day).toBe(2);
  expect(curses.market().families).toEqual(day2.families);
  expect(curses.market().leftMs).toBeLessThan(DAY_MS - 30_000);
  expect(newDays(bob)).toHaveLength(0);
  expect(world.command('curses:commissions').output).toMatch(/^Market day 2: Quennell's patrons want \w+ and \w+\. The day turns in /);
});

scenario('Quennell pays 150% only for a clean relic of a commissioned family, after a restart too (R26)', async (t) => {
  const { world } = await secondDay(t);
  const day2 = world.server.modules.use('curses').market();
  world.restart();
  const bob = await world.bot('bob');
  await world.advance({ seconds: 2 });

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
});

/*
 * A full day of server time turns the market by itself. Two hours in one test took over a minute
 * alone and could run out of time on a busy machine, so the day is played in legs, a test each.
 * Every leg starts from the saved record the leg before it is checked to end on, so together they
 * play the whole day: a leg that loses or gains a second, or turns early, fails.
 */
const LEG_MS = 10 * 60_000;
const LEGS = DAY_MS / LEG_MS;
for (let leg = 1; leg <= LEGS; leg++) {
  const [from, to] = [(leg - 1) * LEG_MS, leg * LEG_MS];
  const what = leg < LEGS ? 'the day goes on, nothing announced' : 'the day turns by itself, announced once';
  scenario(`a full market day, minutes ${from / 60_000}-${to / 60_000}: ${what} (R26)`, async (t) => {
    const world = await t.startGame(game, { seed: 3 });
    world.storage.kvSet('curses', 'market', day2After(from));
    world.restart(); // the game comes up on the saved day
    const curses = world.server.modules.use('curses');
    const bob = await world.bot('bob');
    expect(saved(world)).toEqual(day2After(from));
    expect(curses.market()).toEqual({ day: 2, families: DAY2.families, leftMs: DAY_MS - from });
    expect(newDays(bob)).toHaveLength(0);
    if (leg < LEGS) {
      await world.advance({ ms: LEG_MS });
      expect(saved(world)).toEqual(day2After(to));
      expect(curses.market()).toEqual({ day: 2, families: DAY2.families, leftMs: DAY_MS - to });
      expect(newDays(bob)).toHaveLength(0);
    } else {
      await world.advance({ ms: curses.market().leftMs + 1000 });
      expect(curses.market().day).toBe(3);
      expect(newDays(bob)).toHaveLength(1);
    }
  });
}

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
