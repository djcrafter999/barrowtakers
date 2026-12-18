import { fileURLToPath } from 'node:url';
import type { Bot } from '@flagstone-engine/bots';
import type {} from '@flagstone-engine/flags/shared';
import { Bag } from '@flagstone-engine/inventory/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import type { TestWorld } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { CIRCLES, HESSEL } from '../map-scripts/marrowby.ts';
import type {} from '../modules/curses/shared.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;
type Offer = { slot: number; item: string; fee: number; needs: number };

/** Stands the bot by Hessel and opens her panel; returns what it offers. */
async function offer(world: TestWorld, bot: Bot): Promise<Offer[]> {
  world.command(`teleport ${bot.self().name} ${HESSEL.x} ${HESSEL.y + 1}`);
  await world.advance({ ticks: 2 });
  world.command(`curses:cleansing ${bot.self().name}`);
  await world.advance({ ticks: 1 });
  return (bot.events().filter((e) => e.name === 'curses:cleansing').at(-1)?.data as { relics: Offer[] }).relics;
}

/** Cleanses one of `item` from the bot's bag: pay, walk to a circle, stand. */
async function cleanse(world: TestWorld, bot: Bot, item: string) {
  const clean = () => bot.heard().filter((l) => l.text.endsWith('It is clean.')).length;
  const done = clean();
  const relics = await offer(world, bot);
  const o = relics.find((r) => r.item === item);
  if (o === undefined) throw new Error(`${item} not offered`);
  expect((await bot.intent('curses:cleanse', { slot: o.slot })).ok).toBe(true);
  const [circle] = CIRCLES;
  if (circle === undefined) throw new Error('no circles');
  expect(await bot.moveTo(circle.x, circle.y)).toEqual({ ok: true });
  await bot.waitFor(() => clean() > done, { what: 'the rite', timeoutTicks: 400 });
  await world.advance({ ticks: 1 });
}

scenario('the first Tide-Torc cleansed whispers Saltfather, sets name_brine_torc and name-rank 1; a second gives no name (R29)', async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const flags = world.server.modules.use('flags');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  inventory.give(id, R('brine_torc'), 2);
  inventory.addCurrency(id, 100);

  await cleanse(world, ann, R('brine_torc'));
  expect(flags.get(id, 'name_brine_torc')).toBe(1);
  expect(flags.get(id, 'name_rank')).toBe(1);

  const before = ann.heard().length;
  await cleanse(world, ann, R('brine_torc'));
  expect(ann.heard().slice(before).some((l) => l.text.includes('whispers a name'))).toBe(false);
  expect(ann.heard().filter((l) => l.text.includes('whispers a name: Saltfather.')).length).toBe(1);
  expect(flags.get(id, 'name_rank')).toBe(1);
  expect(inventory.count(id, R('brine_torc_clean'))).toBe(2);

  // A second king's name raises the rank to 2.
  inventory.give(id, R('gull_brooch'), 1);
  await cleanse(world, ann, R('gull_brooch'));
  expect(flags.get(id, 'name_gull_brooch')).toBe(1);
  expect(flags.get(id, 'name_rank')).toBe(2);
});

scenario("a rank-0 taker cannot begin the Salt-King's Helm's rank-18 rite; the panel says 'Needs 18 names' (R28)", async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  inventory.give(id, R('hrothmund_helm'), 1);
  inventory.give(id, R('drowned_cup'), 1);
  inventory.addCurrency(id, 500);
  const relics = await offer(world, ann);
  expect(relics.find((r) => r.item === R('hrothmund_helm'))).toMatchObject({ needs: 18 });
  expect(relics.find((r) => r.item === R('drowned_cup'))).toMatchObject({ needs: 0 });
  const helm = world.server.world.instanceOf(id)?.entities.get(id, Bag)?.slots.findIndex((s) => s?.item === R('hrothmund_helm')) ?? -1;
  expect(await ann.intent('curses:cleanse', { slot: helm })).toMatchObject({ ok: false, code: 'needs_names' });
  expect(inventory.currency(id)).toBe(500);
  expect(world.server.modules.use('curses').rite(id)).toBeUndefined();
});
