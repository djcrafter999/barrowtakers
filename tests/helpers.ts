import { OpenDialogue } from '@flagstone-engine/dialogue/shared';
import { Bag } from '@flagstone-engine/inventory/shared';
import type {} from '@flagstone-engine/parties/shared';
import type {} from '@flagstone-engine/inventory/shared';
import type {} from '@flagstone-engine/skills/shared';
import type { EntityId } from '@flagstone-engine/schema';
import type { Bot } from '@flagstone-engine/bots';
import type { ScenarioContext, TestWorld } from '@flagstone-engine/testkit';
import type { MapInstance } from '@flagstone-engine/sim';
import type {} from '@flagstone-engine/stats/shared';
import type {} from '../modules/barrows/shared.ts';
import { CIRCLES, HESSEL } from '../map-scripts/marrowby.ts';
import { expect } from 'vitest';

/** Puts `others` in `leader`'s party (invite and accept). */
export async function party(world: TestWorld, leader: Bot, ...others: Bot[]): Promise<void> {
  for (const other of others) {
    const r = await leader.intent('parties:invite', { name: other.self().name });
    if (!r.ok) throw new Error(`invite failed: ${JSON.stringify(r)}`);
    await world.advance({ ticks: 1 });
    const answer = await other.intent('parties:answer', { entity: leader.self().id, accept: true });
    if (!answer.ok) throw new Error(`answer failed: ${JSON.stringify(answer)}`);
  }
  await world.advance({ ticks: 1 });
}

/** Teleports a bot to the tile in front of the Brinebarrow mouth and walks it in. */
export async function enterBrinebarrow(world: TestWorld, bot: Bot): Promise<void> {
  // The mouth wants a charter (R40); tests that are not about the charter hand one out.
  const flags = world.server.modules.use('flags');
  if (flags.get(bot.self().id as EntityId, 'charter_tier') < 1) flags.set(bot.self().id as EntityId, 'charter_tier', 1);
  const here = bot.self();
  if (bot.mapId() !== 'barrowtakers:downs' || here.x !== 40 || here.y !== 31)
    world.command(`teleport ${bot.self().name} 40 31 0 barrowtakers:downs`);
  await bot.waitFor(() => bot.mapId() === 'barrowtakers:downs', { what: 'the Downs' });
  await world.advance({ ticks: 2 }); // let the teleport land before walking
  await bot.intent('core:moveTo', { x: 40, y: 30, floor: 0 });
  await bot.waitFor(() => bot.mapId() === 'barrowtakers:brinebarrow', { what: 'Brinebarrow', timeoutTicks: 200 });
}

/** The key of the instance a bot is in. */
export function instanceKey(world: TestWorld, bot: Bot): string | undefined {
  return world.server.world.instanceOf(bot.self().id as EntityId)?.key;
}

/** Puts an item on the ground under a bot and has it pick it up (a real pickup: `pickedUp` and all). */
export async function pickUp(world: TestWorld, bot: Bot, item: string): Promise<void> {
  const id = bot.self().id as EntityId;
  const instance = world.server.world.instanceOf(id);
  if (instance === undefined) throw new Error('bot is nowhere');
  const self = bot.self();
  const [ground] = world.server.modules.use('inventory').spawnGround(instance, { x: self.x, y: self.y, floor: self.floor ?? 0 }, item, 1);
  if (ground === undefined) throw new Error(`could not drop ${item}`);
  const r = await bot.intent('inventory:pickUp', { entity: ground });
  if (!r.ok) throw new Error(`pick up failed: ${JSON.stringify(r)}`);
}

/** A bot's stacks of a status (0 if it has none). */
export function stacks(world: TestWorld, bot: Bot, status: string): number {
  return (
    world.server.modules
      .use('skills')
      .statuses(bot.self().id as EntityId)
      .find((s) => s.id === status)?.stacks ?? 0
  );
}

/** A taker the dead cannot kill, standing in Brinebarrow, so the rising can be counted. */
export async function unkillable(t: ScenarioContext, game: string, seed = 5) {
  const world = await t.startGame(game, { seed });
  const stats = world.server.modules.use('stats');
  const ann = await world.bot('ann');
  await enterBrinebarrow(world, ann);
  const id = ann.self().id as EntityId;
  stats.addModifier(id, { source: 'test', target: 'health', add: 1_000_000 });
  stats.addModifier(id, { source: 'test', target: 'defense', add: 1_000 });
  stats.restore(id);
  const instance = world.server.world.instanceOf(id) as MapInstance;
  return { world, ann, instance, barrows: world.server.modules.use('barrows') };
}


/** Teleports a bot next to a townsperson (one tile south of `at`) and starts talking. */
export async function talkTo(world: TestWorld, bot: Bot, npcId: string, at: { x: number; y: number }): Promise<void> {
  const id = bot.self().id as EntityId;
  if (bot.mapId() !== 'barrowtakers:marrowby') {
    world.command(`teleport ${bot.self().name} ${at.x} ${at.y + 1} 0 barrowtakers:marrowby`);
    await bot.waitFor(() => bot.mapId() === 'barrowtakers:marrowby', { what: 'Marrowby' });
  } else world.command(`teleport ${bot.self().name} ${at.x} ${at.y + 1}`);
  await world.advance({ ticks: 2 });
  const instance = world.server.world.instanceOf(id);
  if (instance === undefined) throw new Error('bot is nowhere');
  const npc = world.server.modules.use('npc');
  const who = npc.list(instance).find((e) => npc.npcOf(e) === npcId);
  if (who === undefined) throw new Error(`${npcId} is not here`);
  const r = await bot.intent('dialogue:talk', { entity: who });
  if (!r.ok) throw new Error(`talk failed: ${JSON.stringify(r)}`);
  await world.advance({ ticks: 1 });
}

/** Picks the answer whose text starts with `text` in the open dialogue. */
export async function answer(world: TestWorld, bot: Bot, text: string): Promise<void> {
  const id = bot.self().id as EntityId;
  const open = world.server.world.instanceOf(id)?.entities.get(id, OpenDialogue);
  const choice = open?.choices.findIndex((c) => c.startsWith(text)) ?? -1;
  if (choice < 0) throw new Error(`no answer '${text}' in ${JSON.stringify(open)}`);
  const r = await bot.intent('dialogue:choose', { choice });
  if (!r.ok) throw new Error(`choose failed: ${JSON.stringify(r)}`);
  await world.advance({ ticks: 1 });
}

type Offer = { slot: number; item: string; fee: number; needs: number };

/** Stands the bot by Hessel and opens her panel; returns what it offers. */
export async function offer(world: TestWorld, bot: Bot): Promise<Offer[]> {
  world.command(`teleport ${bot.self().name} ${HESSEL.x} ${HESSEL.y + 1}`);
  await world.advance({ ticks: 2 });
  world.command(`curses:cleansing ${bot.self().name}`);
  await world.advance({ ticks: 1 });
  return (bot.events().filter((e) => e.name === 'curses:cleansing').at(-1)?.data as { relics: Offer[] }).relics;
}

/** Cleanses one of `item` from the bot's bag: pay, walk to a circle, stand. */
export async function cleanse(world: TestWorld, bot: Bot, item: string, circleIndex = 0) {
  // Counted by the clean twin in the bag: a bot keeps only its latest messages, so a count of
  // "It is clean." lines stops rising on a long run.
  const inventory = world.server.modules.use('inventory');
  const clean = () => inventory.count(bot.self().id as EntityId, `${item}_clean`);
  const done = clean();
  const relics = await offer(world, bot);
  const o = relics.find((r) => r.item === item);
  if (o === undefined) throw new Error(`${item} not offered`);
  expect((await bot.intent('curses:cleanse', { slot: o.slot })).ok).toBe(true);
  const circle = CIRCLES[circleIndex];
  if (circle === undefined) throw new Error('no circles');
  expect(await bot.moveTo(circle.x, circle.y)).toEqual({ ok: true });
  await bot.waitFor(() => clean() > done, { what: 'the rite', timeoutTicks: 1200 });
  await world.advance({ ticks: 1 });
}

/** Trades the whole stacks of `items` (by item id) from `from` to `to`, with nothing back: request, answer, offer, ready, confirm (R42). */
export async function trade(world: TestWorld, from: Bot, to: Bot, items: string[], currency = 0): Promise<void> {
  const ok = (r: { ok: boolean }, what: string) => {
    if (!r.ok) throw new Error(`${what} failed: ${JSON.stringify(r)}`);
  };
  ok(await from.intent('trade:request', { entity: to.self().id }), 'trade request');
  await world.advance({ ticks: 1 });
  ok(await to.intent('trade:answer', { entity: from.self().id, accept: true }), 'trade answer');
  await world.advance({ ticks: 1 });
  const id = from.self().id as EntityId;
  const slots = world.server.world.instanceOf(id)?.entities.get(id, Bag)?.slots ?? [];
  const offer = slots.flatMap((s, slot) => (s !== null && items.includes(s.item) ? [{ slot, count: s.count }] : []));
  ok(await from.intent('trade:offer', { items: offer, currency: 0 }), 'offer');
  ok(await to.intent('trade:offer', { items: [], currency }), 'offer back');
  await world.advance({ ticks: 1 });
  ok(await from.intent('trade:ready', {}), 'ready');
  ok(await to.intent('trade:ready', {}), 'ready back');
  await world.advance({ ticks: 1 });
  ok(await from.intent('trade:confirm', {}), 'confirm');
  ok(await to.intent('trade:confirm', {}), 'confirm back');
}

/** Walks up to a townsperson, talks, and takes the first answer (which opens their shop). */
export async function openShopOf(world: TestWorld, bot: Bot, npcId: string, at: { x: number; y: number }) {
  const id = bot.self().id as EntityId;
  const instance = world.server.world.instanceOf(id);
  if (instance === undefined) throw new Error('bot is nowhere');
  const npc = world.server.modules.use('npc');
  const keeper = npc.list(instance).find((e) => npc.npcOf(e) === npcId);
  if (keeper === undefined) throw new Error(`${npcId} is not in Marrowby`);
  world.command(`teleport ${bot.self().name} ${at.x} ${at.y + 1}`);
  await world.advance({ ticks: 2 });
  expect((await bot.intent('dialogue:talk', { entity: keeper })).ok).toBe(true);
  expect((await bot.intent('dialogue:choose', { choice: 0 })).ok).toBe(true);
  await world.advance({ ticks: 1 });
}

/** Sells one of an item from the open shop as the player would: the groats it paid, or the refusal. */
export async function sell(world: TestWorld, bot: Bot, item: string) {
  const id = bot.self().id as EntityId;
  const inventory = world.server.modules.use('inventory');
  const instance = world.server.world.instanceOf(id);
  const slot = instance?.entities.get(id, Bag)?.slots.findIndex((s) => s?.item === item) ?? -1;
  if (slot < 0) throw new Error(`no ${item} in the bag`);
  const before = inventory.currency(id);
  const r = await bot.intent('shops:sell', { slot });
  return r.ok ? { paid: inventory.currency(id) - before } : { refused: true, kept: inventory.count(id, item) };
}

/**
 * Marks a quest done the short way, its prerequisites first: start, every objective counted
 * (items given, flags set), then complete. For tests about what comes after a quest, not the quest.
 */
export function finishQuest(world: TestWorld, id: EntityId, quest: string): void {
  const quests = world.server.modules.use('quests');
  if (quests.state(id, quest) === 'done') return;
  const def = quests.quest(quest);
  if (def === undefined) throw new Error(`no quest ${quest}`);
  for (const q of def.requires?.quests ?? []) finishQuest(world, id, q);
  const flags = world.server.modules.use('flags');
  for (const [flag, min] of Object.entries(def.requires?.flags ?? {})) if (flags.get(id, flag) < Number(min)) flags.set(id, flag, Number(min));
  const stats = world.server.modules.use('stats');
  while (stats.level(id) < (def.requires?.level ?? 1)) stats.addXp(id, stats.xpToNext(stats.level(id)));
  if (quests.state(id, quest) !== 'active') {
    const r = quests.start(id, quest);
    if (!r.ok) throw new Error(`could not start ${quest}: ${JSON.stringify(r)}`);
  }
  for (const stage of def.stages) {
    for (const o of stage.objectives) {
      const count = 'count' in o && typeof o.count === 'number' ? o.count : 1;
      if ('custom' in o) quests.progress(id, 'custom', o.custom, count);
      else if ('talk' in o) quests.progress(id, 'talk', o.talk);
      else if ('kill' in o) quests.progress(id, 'kill', o.kill, count);
      else if ('collect' in o) world.server.modules.use('inventory').give(id, o.collect, count);
      else if ('flag' in o) flags.set(id, o.flag, count);
      else throw new Error(`finishQuest cannot do ${JSON.stringify(o)} in ${quest}`);
    }
  }
  const done = quests.complete(id, quest);
  if (!done.ok) throw new Error(`could not complete ${quest}: ${JSON.stringify(done)}`);
}
