import { fileURLToPath } from 'node:url';
import type { Bot } from '@flagstone-engine/bots';
import type {} from '@flagstone-engine/dialogue/shared';
import { Bag } from '@flagstone-engine/inventory/shared';
import type {} from '@flagstone-engine/npc/shared';
import type { EntityId } from '@flagstone-engine/schema';
import type {} from '@flagstone-engine/stats/shared';
import { scenario } from '@flagstone-engine/testkit';
import type { TestWorld } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { CIRCLES, HESSEL } from '../map-scripts/marrowby.ts';
import type {} from '../modules/curses/shared.ts';
import type {} from '@flagstone-engine/particles/shared';
import type {} from '@flagstone-engine/audio/shared';
import { stacks } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;
const CUP = R('drowned_cup');
const FEE = 18; // 40% of the Drowned Cup's 45, rounded down

const slotOf = (world: TestWorld, bot: Bot, item: string) => {
  const id = bot.self().id as EntityId;
  return world.server.world.instanceOf(id)?.entities.get(id, Bag)?.slots.findIndex((s) => s?.item === item) ?? -1;
};

/** Gives a bot the cup (in slot 2, after two tonics) and groats, walks it to Hessel and pays for the rite. */
async function payForCup(world: TestWorld, bot: Bot, groats = 100) {
  const id = bot.self().id as EntityId;
  const inventory = world.server.modules.use('inventory');
  inventory.give(id, R('tonic_small'), 1);
  inventory.give(id, R('whalebone_comb_clean'), 1);
  inventory.give(id, CUP, 1);
  inventory.addCurrency(id, groats);
  const instance = world.server.world.instanceOf(id);
  if (instance === undefined) throw new Error('nowhere');
  const npc = world.server.modules.use('npc');
  const hessel = npc.list(instance).find((e) => npc.npcOf(e) === R('mother_hessel'));
  if (hessel === undefined) throw new Error('no Hessel');
  world.command(`teleport ${bot.self().name} ${HESSEL.x} ${HESSEL.y + 1}`);
  await world.advance({ ticks: 2 });
  expect((await bot.intent('dialogue:talk', { entity: hessel })).ok).toBe(true);
  expect((await bot.intent('dialogue:choose', { choice: 0 })).ok).toBe(true);
  await world.advance({ ticks: 1 });
  const offer = bot.events().filter((e) => e.name === 'curses:cleansing').at(-1)?.data as { relics: { slot: number; item: string; fee: number }[] };
  const cup = offer.relics.find((r) => r.item === CUP);
  expect(cup).toMatchObject({ fee: FEE });
  const slot = slotOf(world, bot, CUP);
  expect((await bot.intent('curses:cleanse', { slot })).ok).toBe(true);
  return { id, slot, inventory };
}

const said = (bot: Bot, text: string) => bot.heard().some((l) => l.text.includes(text));

scenario('a taker pays for a Drowned Cup, stands 10 s on a circle, and has the clean cup in the same slot and 15 XP more (R27, R30)', async (t) => {
  const world = await t.startGame(game);
  const stats = world.server.modules.use('stats');
  const particles = world.server.modules.use('particles');
  const bursts: string[] = [];
  const sounds: string[] = [];
  const audio = world.server.modules.use('audio');
  const play = audio.play.bind(audio);
  audio.play = (sound, at, to) => {
    sounds.push(sound);
    return play(sound, at, to);
  };
  const burst = particles.burst.bind(particles);
  particles.burst = (fx, at) => {
    bursts.push(fx);
    return burst(fx, at);
  };
  const ann = await world.bot('ann');
  const { id, slot, inventory } = await payForCup(world, ann);
  expect(inventory.currency(id)).toBe(100 - FEE);
  expect(stacks(world, ann, R('curse_feeble'))).toBe(1);
  const xp = stats.xp(id);
  const level = stats.level(id);
  const [circle] = CIRCLES;
  if (circle === undefined) throw new Error('no circles');
  expect(await ann.moveTo(circle.x, circle.y)).toEqual({ ok: true });
  await world.advance({ seconds: 9 });
  expect(inventory.count(id, CUP)).toBe(1); // not yet
  await world.advance({ seconds: 1.5 });
  expect(inventory.count(id, CUP)).toBe(0);
  expect(slotOf(world, ann, R('drowned_cup_clean'))).toBe(slot);
  expect(stats.level(id) === level ? stats.xp(id) - xp : 'levelled').toBe(15);
  expect(inventory.currency(id)).toBe(100 - FEE);
  await world.advance({ ticks: 1 });
  expect(stacks(world, ann, R('curse_feeble'))).toBe(0);
  expect(said(ann, 'It is clean.')).toBe(true);
  expect(bursts).toContain(R('fx_cleanse')); // salt sparkle rising from the circle (M6)
  // The hand-bell tolls as she starts and once per 5 s (10 s: at 0 and 5), then the salt hisses and the name is whispered.
  expect(sounds.filter((x) => x === R('rite_toll'))).toHaveLength(2);
  expect(sounds).toContain(R('salt_hiss'));
  expect(sounds).toContain(R('name_hrothmund'));
});

scenario('stepping off, dying, letting go of the relic or running out of time cancels the rite with a full refund (R27)', async (t) => {
  const world = await t.startGame(game);
  const curses = world.server.modules.use('curses');
  const [ann, bob, cat, dan] = await world.bots('ann', 'bob', 'cat', 'dan');
  const [c1, c2, c3] = CIRCLES;
  if (c1 === undefined || c2 === undefined || c3 === undefined) throw new Error('no circles');

  // Ann steps off after 3 s.
  const a = await payForCup(world, ann);
  expect(await ann.moveTo(c1.x, c1.y)).toEqual({ ok: true });
  await world.advance({ seconds: 3 });
  expect(curses.rite(a.id)?.circle).toMatchObject({ x: c1.x, y: c1.y });
  expect(await ann.moveTo(c1.x + 1, c1.y)).toEqual({ ok: true });
  await world.advance({ ticks: 2 });
  expect(curses.rite(a.id)).toBeUndefined();
  expect(a.inventory.currency(a.id)).toBe(100);
  expect(a.inventory.count(a.id, CUP)).toBe(1);
  expect(said(ann, 'you stepped off the circle')).toBe(true);

  // Bob dies on his circle.
  const b = await payForCup(world, bob);
  expect(await bob.moveTo(c2.x, c2.y)).toEqual({ ok: true });
  await world.advance({ seconds: 2 });
  world.command('stats:set bob health 0');
  await world.advance({ ticks: 2 });
  expect(curses.rite(b.id)).toBeUndefined();
  expect(b.inventory.currency(b.id)).toBe(100);
  expect(said(bob, 'you died')).toBe(true);

  // Cat lets go of the cup on her circle.
  const c = await payForCup(world, cat);
  expect(await cat.moveTo(c3.x, c3.y)).toEqual({ ok: true });
  await world.advance({ seconds: 2 });
  expect((await cat.intent('inventory:drop', { bag: c.slot })).ok).toBe(true);
  await world.advance({ ticks: 2 });
  expect(curses.rite(c.id)).toBeUndefined();
  expect(c.inventory.currency(c.id)).toBe(100);
  expect(said(cat, 'the relic left your bag')).toBe(true);

  // Dan never reaches a circle.
  const d = await payForCup(world, dan);
  await world.advance({ seconds: 59 });
  expect(curses.rite(d.id)).toBeDefined();
  await world.advance({ seconds: 1.5 });
  expect(curses.rite(d.id)).toBeUndefined();
  expect(d.inventory.currency(d.id)).toBe(100);
  expect(said(dan, 'you did not reach a circle in time')).toBe(true);
});

scenario('one rite per player and one player per circle; no rite without the fee or away from Hessel (R27)', async (t) => {
  const world = await t.startGame(game);
  const curses = world.server.modules.use('curses');
  const [ann, bob] = await world.bots('ann', 'bob');
  const [c1] = CIRCLES;
  if (c1 === undefined) throw new Error('no circles');
  const a = await payForCup(world, ann);
  expect(await ann.intent('curses:cleanse', { slot: a.slot })).toMatchObject({ ok: false, code: 'rite_in_progress' });
  expect(await ann.moveTo(c1.x, c1.y)).toEqual({ ok: true });
  await world.advance({ seconds: 1 });
  const b = await payForCup(world, bob);
  world.command(`teleport bob ${c1.x} ${c1.y}`); // ann stands there: he lands beside the circle
  await world.advance({ seconds: 2 });
  expect(curses.rite(a.id)?.circle).not.toBeNull();
  expect(bob.self()).not.toMatchObject({ x: c1.x, y: c1.y });
  expect(curses.rite(b.id)?.circle).toBeNull();
  // Poor, or away from Hessel: no rite.
  const inventory = world.server.modules.use('inventory');
  const cat = await world.bot('cat');
  const catId = cat.self().id as EntityId;
  inventory.give(catId, CUP, 1);
  expect(await cat.intent('curses:cleanse', { slot: slotOf(world, cat, CUP) })).toMatchObject({ ok: false, code: 'too_far' });
  world.command(`teleport cat ${CIRCLES[3]?.x} ${CIRCLES[3]?.y}`);
  await world.advance({ ticks: 2 });
  expect(await cat.intent('curses:cleanse', { slot: slotOf(world, cat, CUP) })).toMatchObject({ ok: false, code: 'no_money' });
});
