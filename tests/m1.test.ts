import { fileURLToPath } from 'node:url';
import type { Bot } from '@flagstone-engine/bots';
import { GroundItem } from '@flagstone-engine/inventory/shared';
import { Bag } from '@flagstone-engine/inventory/shared';
import type {} from '@flagstone-engine/npc/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { type MapInstance, Position } from '@flagstone-engine/sim';
import type {} from '@flagstone-engine/stats/shared';
import { scenario } from '@flagstone-engine/testkit';
import type { TestWorld } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { EARTHFALL, ENTRY, MOUTH_TILE, SEALS } from '../map-scripts/brinebarrow.ts';
import { BRINEBARROW_MOUTH } from '../map-scripts/downs.ts';
import { CIRCLES, EAST_GATE, HESSEL, QUENNELL, REEVE, TALLOW } from '../map-scripts/marrowby.ts';
import { relicInfo } from '../modules/curses/relics.ts';
import { answer, enterBrinebarrow, party, talkTo } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;
const idOf = (bot: Bot) => bot.self().id as EntityId;

/**
 * The whole of M1 with two takers in a party (#17). The takers are made tough (a big health
 * pool and armour) so the run tests the systems, not the dice of each fight.
 */
scenario('M1 end to end: charter, a run left at Waking, fence, rite and antiquarian, then a run sealed in by Wrath', async (t) => {
  const world = await t.startGame(game, { seed: 7 });
  const { modules } = world.server;
  const stats = modules.use('stats');
  const npc = modules.use('npc');
  const inventory = modules.use('inventory');
  const barrows = modules.use('barrows');
  const quests = modules.use('quests');
  const flags = modules.use('flags');
  const [ann, bob] = await world.bots('ann', 'bob');
  const takers = [ann, bob];
  for (const b of takers) {
    stats.addModifier(idOf(b), { source: 'test', target: 'health', add: 100_000 });
    stats.addModifier(idOf(b), { source: 'test', target: 'defense', add: 40 });
    stats.addModifier(idOf(b), { source: 'test', target: 'attack', add: 30 });
    stats.restore(idOf(b));
  }

  /** Walks into a portal tile, asking again if something (a critter) stops the walk. */
  const walkThrough = async (bot: Bot, to: { x: number; y: number }, floor: number, map: string) => {
    for (let i = 0; i < 12 && bot.mapId() !== map; i++) {
      await bot.intent('core:moveTo', { x: to.x, y: to.y, floor });
      for (let s = 0; s < 40 && bot.mapId() !== map; s++) {
        await world.advance({ seconds: 0.5 });
        if (!bot.self().moving) break;
      }
    }
    expect(bot.mapId()).toBe(map);
  };
  /** Each taker swings at the nearest barrow creature within reach (the risen come to them). */
  const fight = (instance: MapInstance) => {
    for (const b of takers) {
      const me = instance.entities.get(idOf(b), Position);
      if (me === undefined) continue;
      let best: EntityId | undefined;
      let bestD = 3;
      for (const e of npc.list(instance)) {
        const id = npc.npcOf(e) ?? '';
        if (npc.state(e) === 'dead' || id.endsWith('cist_brine') || id.endsWith('seal_stone')) continue;
        const p = instance.entities.get(e, Position);
        if (p === undefined || p.floor !== me.floor) continue;
        const d = Math.max(Math.abs(p.x - me.x), Math.abs(p.y - me.y));
        if (d < bestD) [best, bestD] = [e, d];
      }
      if (best !== undefined) void b.intent('combat:target', { entity: best });
    }
  };
  const fightFor = async (instance: MapInstance, until: () => boolean, maxSeconds: number) => {
    for (let s = 0; s < maxSeconds && !until(); s++) {
      fight(instance);
      await world.advance({ seconds: 1 });
    }
    expect(until()).toBe(true);
  };
  /** A free tile next to a spot, to stand on and hit it. */
  const beside = (instance: MapInstance, at: { x: number; y: number; floor: number }) => {
    for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const)
      if (instance.isFree(at.x + dx, at.y + dy, at.floor)) return { x: at.x + dx, y: at.y + dy, floor: at.floor };
    throw new Error(`nothing free beside ${JSON.stringify(at)}`);
  };
  const breakObject = async (bot: Bot, instance: MapInstance, e: EntityId) => {
    const p = instance.entities.get(e, Position);
    if (p === undefined) throw new Error('object is nowhere');
    const spot = beside(instance, { x: p.x, y: p.y, floor: p.floor ?? 0 });
    world.command(`teleport ${bot.self().name} ${spot.x} ${spot.y} ${spot.floor}`);
    await world.advance({ ticks: 2 });
    await bot.intent('combat:target', { entity: e });
    await bot.waitFor(() => npc.state(e) === 'dead' || npc.state(e) === undefined, { what: 'it to break', timeoutTicks: 600 });
    await world.advance({ ticks: 2 });
  };
  const relicsOf = (bot: Bot) =>
    (world.server.world.instanceOf(idOf(bot))?.entities.get(idOf(bot), Bag)?.slots ?? []).flatMap((s, slot) =>
      s !== null && relicInfo(inventory.item(s.item)?.tags)?.cursed === true ? [{ slot, item: s.item }] : [],
    );
  const summaries = (bot: Bot) => bot.heard().filter((l) => l.text.startsWith('Run summary, Brinebarrow:'));

  // ---- The charter (both takers) ----
  await party(world, ann, bob);
  for (const b of takers) {
    await talkTo(world, b, R('reeve_hasket'), REEVE);
    await answer(world, b, b === ann ? 'The Spade' : 'The Bell');
    await answer(world, b, b === ann ? 'Yes. The Spade.' : 'Yes. The Bell.');
    await answer(world, b, 'Continue');
    await answer(world, b, 'I want to be a taker');
    for (const [who, at] of [['mother_hessel', HESSEL], ['corvin_tallow', TALLOW], ['ilberd_quennell', QUENNELL]] as const) {
      await talkTo(world, b, R(who), at);
      await b.intent('dialogue:close', {});
    }
    await talkTo(world, b, R('reeve_hasket'), REEVE);
    await b.intent('dialogue:close', {});
    expect(flags.get(idOf(b), 'charter_tier')).toBe(1);
    expect(quests.state(idOf(b), R('q_charter'))).toBe('done');
  }

  // ---- Run 1: walk out of Marrowby, over the Downs, into Brinebarrow ----
  for (const b of takers) {
    world.command(`teleport ${b.self().name} ${EAST_GATE.x - 3} ${EAST_GATE.y}`);
    await world.advance({ ticks: 2 });
    await walkThrough(b, EAST_GATE, 0, R('downs'));
    await walkThrough(b, BRINEBARROW_MOUTH, 0, R('brinebarrow'));
  }
  const run1 = world.server.world.instanceOf(idOf(ann)) as MapInstance;
  expect(world.server.world.instanceOf(idOf(bob))).toBe(run1);
  expect(barrows.stage(run1)).toBe(0);

  // Break three cists and a seal-stone; pick the relics up.
  const objects = (id: string) =>
    npc
      .list(run1)
      .filter((e) => npc.npcOf(e) === R(id) && npc.state(e) !== 'dead')
      .sort((a, b) => (run1.entities.get(a, Position)?.y ?? 0) - (run1.entities.get(b, Position)?.y ?? 0))
      .reverse();
  for (const [i, cist] of objects('cist_brine').filter((e) => (run1.entities.get(e, Position)?.floor ?? 0) === 0).slice(0, 3).entries()) {
    const bot = takers[i % 2] as Bot;
    await breakObject(bot, run1, cist);
    const drops = run1.entities.with(GroundItem).filter((g) => relicInfo(inventory.item(run1.entities.get(g, GroundItem)?.item ?? '')?.tags) !== undefined);
    for (const g of drops) {
      const p = run1.entities.get(g, Position);
      if (p === undefined) continue;
      world.command(`teleport ${bot.self().name} ${p.x} ${p.y} ${p.floor ?? 0}`);
      await world.advance({ ticks: 2 });
      expect((await bot.intent('inventory:pickUp', { entity: g })).ok).toBe(true);
    }
  }
  expect(relicsOf(ann).length + relicsOf(bob).length).toBe(3);
  const beforeSeal = barrows.wake(run1) ?? 0;
  const seal = objects('seal_stone').find((e) => {
    const p = run1.entities.get(e, Position);
    return p?.x === SEALS[0]?.x && p?.y === SEALS[0]?.y;
  });
  if (seal === undefined) throw new Error('no seal-stone');
  await breakObject(ann, run1, seal);
  expect(barrows.wake(run1)).toBeGreaterThanOrEqual(beforeSeal + 4);

  // Hold the entry hall and fight the risen until the barrow is Waking.
  for (const b of takers) world.command(`teleport ${b.self().name} ${ENTRY.x + (b === ann ? -1 : 1)} ${ENTRY.y - 3} 0`);
  await fightFor(run1, () => (barrows.stage(run1) ?? 0) >= 2, 2400);
  expect(barrows.risen(run1).length).toBeGreaterThan(0);
  for (const b of takers) expect(stats.resource(idOf(b), 'health')?.current ?? 0).toBeGreaterThan(0);

  // Leave at Waking: both out by the mouth, one summary each.
  for (const b of takers) await walkThrough(b, MOUTH_TILE, 0, R('downs'));
  await world.advance({ seconds: 1 });
  for (const b of takers) {
    expect(summaries(b)).toHaveLength(1);
    expect(summaries(b)[0]?.text).toMatch(/highest Wake (5\d|6\d|7\d)\./);
  }

  // ---- In town: sell one to the fence, cleanse one, sell it clean ----
  const seller = relicsOf(ann).length > 0 ? ann : bob;
  const sold = relicsOf(seller)[0];
  if (sold === undefined) throw new Error('nothing to sell');
  await talkTo(world, seller, R('corvin_tallow'), TALLOW);
  await answer(world, seller, "Show me what you'd pay");
  const before = inventory.currency(idOf(seller));
  expect((await seller.intent('shops:sell', { slot: sold.slot })).ok).toBe(true);
  expect(inventory.currency(idOf(seller))).toBe(before + Math.floor((inventory.item(sold.item)?.value ?? 0) * 0.35));

  const cleanser = relicsOf(ann).length > 0 ? ann : bob;
  const cup = relicsOf(cleanser)[0];
  if (cup === undefined) throw new Error('nothing to cleanse');
  await talkTo(world, cleanser, R('mother_hessel'), HESSEL);
  await answer(world, cleanser, 'I have something to put down');
  expect((await cleanser.intent('curses:cleanse', { slot: cup.slot })).ok).toBe(true);
  const [circle] = CIRCLES;
  if (circle === undefined) throw new Error('no circles');
  expect(await cleanser.moveTo(circle.x, circle.y)).toEqual({ ok: true });
  await world.advance({ seconds: 10.5 });
  const clean = `${cup.item}_clean`;
  expect(inventory.count(idOf(cleanser), clean)).toBe(1);
  await talkTo(world, cleanser, R('ilberd_quennell'), QUENNELL);
  await answer(world, cleanser, 'I have clean relics to sell');
  const cleanSlot = world.server.world.instanceOf(idOf(cleanser))?.entities.get(idOf(cleanser), Bag)?.slots.findIndex((s) => s?.item === clean) ?? -1;
  const beforeClean = inventory.currency(idOf(cleanser));
  expect((await cleanser.intent('shops:sell', { slot: cleanSlot })).ok).toBe(true);
  // Full value, and half again if today's market commissions its family (R26).
  const worth = inventory.item(clean)?.value ?? 0;
  const family = world.server.modules.use('curses').market().families.find((f) => inventory.item(cup.item)?.tags.includes(f));
  expect(inventory.currency(idOf(cleanser))).toBe(beforeClean + worth + (family === undefined ? 0 : Math.floor(worth * 0.5)));

  // ---- Run 2: back in, wait for Wrath, sealed in for 90 s ----
  // Whoever is still on the Downs goes first, so the tile before the mouth is free for the other.
  for (const b of [...takers].sort((x) => (x.mapId() === R('downs') ? -1 : 1))) await enterBrinebarrow(world, b);
  const run2 = world.server.world.instanceOf(idOf(ann)) as MapInstance;
  for (const b of takers) world.command(`teleport ${b.self().name} ${ENTRY.x + (b === ann ? -1 : 1)} ${ENTRY.y - 3} 0`);
  await fightFor(run2, () => (barrows.stage(run2) ?? 0) >= 4, 4000);
  expect(barrows.king(run2)).toBe('risen');
  expect(barrows.sealed(run2)).toBe(true);
  for (const e of EARTHFALL) expect(run2.isFree(e.x, e.y, e.floor)).toBe(false);
  const sealedAt = run2.tick;
  await fightFor(run2, () => !barrows.sealed(run2), 120);
  expect((run2.tick - sealedAt) / run2.ticksFor(1000)).toBeGreaterThanOrEqual(89); // sealed in for 90 s
  for (const e of EARTHFALL) expect(run2.isFree(e.x, e.y, e.floor)).toBe(true);
  for (const b of takers) await walkThrough(b, MOUTH_TILE, 0, R('downs'));
}, 180_000); // Wake +1 every 24 s (R32): the two waits are 40 simulated minutes and more
