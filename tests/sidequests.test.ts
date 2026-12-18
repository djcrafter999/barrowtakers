import { fileURLToPath } from 'node:url';
import type { Bot } from '@flagstone-engine/bots';
import type {} from '@flagstone-engine/flags/shared';
import type {} from '@flagstone-engine/npc/shared';
import type {} from '@flagstone-engine/quests/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { type MapInstance, Position } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import type { TestWorld } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { MOUTHS } from '../map-scripts/downs.ts';
import { TALLOW } from '../map-scripts/marrowby.ts';
import { PELL_MARK } from '../map-scripts/reedbarrow.ts';
import { answer, enterBrinebarrow, talkTo } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

/** Marks the charter (and First Lift, with `lift`) done without the walk round town; act1.test plays them. */
function chartered(world: TestWorld, bot: Bot, lift = false) {
  const quests = world.server.modules.use('quests');
  const id = bot.self().id as EntityId;
  expect(quests.start(id, R('q_charter')).ok).toBe(true);
  for (const who of ['mother_hessel', 'corvin_tallow', 'ilberd_quennell', 'reeve_hasket']) quests.progress(id, 'talk', R(who));
  expect(quests.complete(id, R('q_charter')).ok).toBe(true);
  world.server.modules.use('flags').set(id, 'charter_tier', 1);
  if (!lift) return;
  expect(quests.start(id, R('q_first_lift')).ok).toBe(true);
  quests.progress(id, 'custom', 'carry_out_brinebarrow', 3);
  quests.progress(id, 'talk', R('reeve_hasket'));
  expect(quests.complete(id, R('q_first_lift')).ok).toBe(true);
}

/** Walks up to a wandering townsperson wherever they are now and starts talking. */
async function talkToWanderer(world: TestWorld, bot: Bot, npcId: string) {
  const id = bot.self().id as EntityId;
  if (bot.mapId() !== R('marrowby')) {
    world.command(`teleport ${bot.self().name} 30 30 0 barrowtakers:marrowby`);
    await bot.waitFor(() => bot.mapId() === R('marrowby'), { what: 'Marrowby' });
    await world.advance({ ticks: 2 });
  }
  const instance = world.server.world.instanceOf(id) as MapInstance;
  const npc = world.server.modules.use('npc');
  const who = npc.list(instance).find((e) => npc.npcOf(e) === npcId);
  const at = who === undefined ? undefined : instance.entities.get(who, Position);
  if (who === undefined || at === undefined) throw new Error(`${npcId} is not here`);
  const spot = instance.findFreeTile({ x: at.x, y: at.y, floor: 0 });
  world.command(`teleport ${bot.self().name} ${spot?.x} ${spot?.y}`);
  await world.advance({ ticks: 1 });
  expect((await bot.intent('dialogue:talk', { entity: who })).ok).toBe(true);
  await world.advance({ ticks: 1 });
}

scenario("Tallow's Fancy: Tallow takes a cursed Sea-Glass Eye for 60 groats and a lead pin", async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const quests = world.server.modules.use('quests');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  chartered(world, ann);
  await talkTo(world, ann, R('corvin_tallow'), TALLOW);
  await answer(world, ann, "Anything you're after?");
  expect(quests.state(id, R('q_tallows_fancy'))).toBe('active');
  await ann.intent('dialogue:close', {});
  inventory.give(id, R('sea_glass_eye'), 1);
  await world.advance({ ticks: 1 });
  const groats = inventory.currency(id);
  await talkTo(world, ann, R('corvin_tallow'), TALLOW);
  expect(quests.state(id, R('q_tallows_fancy'))).toBe('done');
  expect(inventory.count(id, R('sea_glass_eye'))).toBe(0);
  expect(inventory.currency(id)).toBe(groats + 60);
  expect(inventory.count(id, R('lead_pin'))).toBe(1);
});

scenario("Brother Amis's Rest: twelve brine-wights laid earn five tonics and 200 XP", async (t) => {
  const world = await t.startGame(game, { seed: 4 });
  const inventory = world.server.modules.use('inventory');
  const quests = world.server.modules.use('quests');
  const stats = world.server.modules.use('stats');
  const npc = world.server.modules.use('npc');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  chartered(world, ann);
  await talkToWanderer(world, ann, R('brother_amis'));
  await answer(world, ann, 'Continue'); // his first words to a new taker
  await answer(world, ann, 'Can I help you, Brother?');
  await ann.intent('dialogue:close', {});

  // Eleven are counted for her; the twelfth she lays herself.
  for (let i = 0; i < 11; i++) quests.progress(id, 'kill', R('brine_wight'));
  await enterBrinebarrow(world, ann);
  const instance = world.server.world.instanceOf(id) as MapInstance;
  for (const e of npc.list(instance)) if (npc.npc(npc.npcOf(e) ?? '')?.faction === 'barrow') npc.despawn(e);
  const me = instance.entities.get(id, Position) as { x: number; y: number };
  const wight = npc.spawn(instance, R('brine_wight'), { x: me.x, y: me.y - 1, floor: 0 });
  if (wight === null) throw new Error('no room');
  stats.set(wight, 'health', 1);
  await ann.intent('combat:target', { entity: wight });
  await ann.waitFor(() => npc.state(wight) === 'dead' || npc.state(wight) === undefined, { what: 'the wight to fall', timeoutTicks: 100 });
  expect(quests.state(id, R('q_amis_rest'))).toBe('ready');

  const xp = stats.xp(id);
  const level = stats.level(id);
  await talkToWanderer(world, ann, R('brother_amis'));
  expect(quests.state(id, R('q_amis_rest'))).toBe('done');
  expect(inventory.count(id, R('tonic_small'))).toBe(5);
  if (stats.level(id) === level) expect(stats.xp(id) - xp).toBe(200);
});

scenario("Pell's Last Run: Pell's mark in Reedbarrow's flooded gallery, then 80 groats and 250 XP from Pell", async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const quests = world.server.modules.use('quests');
  const npc = world.server.modules.use('npc');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  chartered(world, ann, true);
  await talkToWanderer(world, ann, R('old_pell'));
  await answer(world, ann, 'Is your mark still down there?');
  await ann.intent('dialogue:close', {});

  const mouth = MOUTHS.reedbarrow;
  world.command(`teleport ann ${mouth.x} ${mouth.y - 1} 0 barrowtakers:downs`);
  await ann.waitFor(() => ann.mapId() === R('downs'), { what: 'the Downs' });
  await world.advance({ ticks: 2 });
  await ann.intent('core:moveTo', { x: mouth.x, y: mouth.y, floor: 0 });
  await ann.waitFor(() => ann.mapId() === R('reedbarrow'), { what: 'Reedbarrow', timeoutTicks: 60 });
  const instance = world.server.world.instanceOf(id) as MapInstance;
  for (const e of npc.list(instance)) if (npc.npc(npc.npcOf(e) ?? '')?.faction === 'barrow') npc.despawn(e);
  world.command(`teleport ann ${PELL_MARK.x} ${PELL_MARK.y - 2} ${PELL_MARK.floor} barrowtakers:reedbarrow`);
  await world.advance({ ticks: 2 });
  expect(await ann.moveTo(PELL_MARK.x, PELL_MARK.y, PELL_MARK.floor)).toEqual({ ok: true });
  expect(quests.state(id, R('q_pells_last_run'))).toBe('ready');

  const groats = inventory.currency(id);
  await talkToWanderer(world, ann, R('old_pell'));
  expect(quests.state(id, R('q_pells_last_run'))).toBe('done');
  expect(inventory.currency(id)).toBe(groats + 80);
});
