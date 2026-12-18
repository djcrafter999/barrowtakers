import { fileURLToPath } from 'node:url';
import type { Bot } from '@flagstone-engine/bots';
import type {} from '@flagstone-engine/combat/shared';
import type {} from '@flagstone-engine/dialogue/shared';
import type {} from '@flagstone-engine/flags/shared';
import { GroundItem } from '@flagstone-engine/inventory/shared';
import type {} from '@flagstone-engine/npc/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { type MapInstance, Position } from '@flagstone-engine/sim';
import type {} from '@flagstone-engine/skills/shared';
import type {} from '@flagstone-engine/stats/shared';
import { scenario, type TestWorld } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { LID_SPOT, THRONE_SPOT, WENNA_SPOT } from '../map-scripts/long_barrow.ts';
import type {} from '../modules/barrows/shared.ts';
import { answer, finishQuest, party } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;
export const SAELRED_NAMES = ['name_nail_bracelet', 'name_lid_tablet', 'name_last_breath_flask', 'name_unrung_bell', 'name_burial_chain'];

/**
 * Takers in the Lid chamber of one copy of the Long Barrow, unkillable, with the creatures cleared;
 * those listed in `named` know Saelred's five names. Wrath raises Saelred at his coffin's foot.
 */
export async function atTheLid(world: TestWorld, names: string[], named: string[]) {
  const npc = world.server.modules.use('npc');
  const stats = world.server.modules.use('stats');
  const flags = world.server.modules.use('flags');
  const bots = await world.bots(...names);
  const [first, ...rest] = bots as [Bot, ...Bot[]];
  if (rest.length > 0) await party(world, first, ...rest);
  for (const [i, b] of bots.entries()) {
    const id = b.self().id as EntityId;
    flags.set(id, 'charter_tier', 3);
    if (named.includes(b.self().name ?? "")) for (const f of SAELRED_NAMES) flags.set(id, f, 1);
    world.command(`teleport ${b.self().name} ${LID_SPOT.x - 3} ${LID_SPOT.y - 3 + i} -2 barrowtakers:long_barrow`);
    await b.waitFor(() => b.mapId() === R('long_barrow'), { what: 'the Long Barrow' });
    stats.addModifier(id, { source: 'test', target: 'health', add: 1_000_000 });
    stats.addModifier(id, { source: 'test', target: 'defense', add: 1_000 });
    stats.restore(id);
  }
  await world.advance({ ticks: 2 });
  const instance = world.server.world.instanceOf(first.self().id as EntityId) as MapInstance;
  for (const e of npc.list(instance)) if (npc.npc(npc.npcOf(e) ?? '')?.faction === 'barrow') npc.despawn(e);
  world.server.modules.use('barrows').set(instance, 100);
  const saelred = npc.list(instance).find((e) => npc.npcOf(e) === R('saelred_unburied'));
  const lid = npc.list(instance).find((e) => npc.npcOf(e) === R('the_lid'));
  if (saelred === undefined || lid === undefined) throw new Error('no Saelred or no Lid');
  return { bots, instance, saelred, lid };
}

/** Beats Saelred down below a quarter of his health and lets the barrow notice. */
export async function beatDown(world: TestWorld, saelred: EntityId) {
  const stats = world.server.modules.use('stats');
  const max = stats.resource(saelred, 'health')?.max ?? 0;
  stats.set(saelred, 'health', Math.floor(max * 0.24));
  await world.advance({ ticks: 6 });
}

/** A taker walks beside the Lid and speaks the names (the dialogue's first choice when they know them). */
export async function speak(world: TestWorld, bot: Bot, lid: EntityId) {
  world.command(`teleport ${bot.self().name} ${LID_SPOT.x - 2} ${LID_SPOT.y} -2`);
  await world.advance({ ticks: 2 });
  expect((await bot.intent('dialogue:talk', { entity: lid })).ok).toBe(true);
  return bot.intent('dialogue:choose', { choice: 0 });
}

scenario('Saelred kneels at the Lid below 25% and cannot be fought; a taker with his five names lays him: every taker inside is marked, a crown half drops, Wake falls to 60 (R46)', async (t) => {
  const world = await t.startGame(game, { seed: 7 });
  const combat = world.server.modules.use('combat');
  const flags = world.server.modules.use('flags');
  const barrows = world.server.modules.use('barrows');
  const { bots, instance, saelred, lid } = await atTheLid(world, ['ann', 'bob'], ['ann']);
  const [ann, bob] = bots as [Bot, Bot];
  const annId = ann.self().id as EntityId;
  const bobId = bob.self().id as EntityId;
  expect(instance.entities.get(saelred, Position)).toMatchObject(THRONE_SPOT);
  expect(combat.canAttack(bobId, saelred)).toBe(true);

  await beatDown(world, saelred);
  expect(barrows.kneeling(instance)?.npc).toBe(saelred);
  const at = instance.entities.get(saelred, Position);
  expect(Math.max(Math.abs((at?.x ?? 0) - LID_SPOT.x), Math.abs((at?.y ?? 0) - LID_SPOT.y))).toBeLessThanOrEqual(2);
  expect(combat.canAttack(bobId, saelred)).toBe(false);
  expect(combat.canAttack(saelred, bobId)).toBe(false);
  expect(bob.heard().some((l) => l.text.includes('falls to his knees at the Lid'))).toBe(true);
  // Not even a sling volley dropped on his head touches him.
  const stats = world.server.modules.use('stats');
  const before = stats.resource(saelred, 'health')?.current;
  const kneelAt = instance.entities.get(saelred, Position) as { x: number; y: number };
  expect(world.server.modules.use('skills').use(bobId, R('volley'), { x: kneelAt.x, y: kneelAt.y }, { learned: false }).ok).toBe(true);
  await world.advance({ seconds: 2 });
  expect(stats.resource(saelred, 'health')?.current ?? 0).toBeGreaterThanOrEqual(before ?? 0);

  // Ten seconds in, the named taker speaks.
  await world.advance({ seconds: 10 });
  expect((await speak(world, ann, lid)).ok).toBe(true);
  await world.advance({ ticks: 2 });
  expect(npc(world).list(instance)).not.toContain(saelred);
  for (const id of [annId, bobId]) expect(flags.get(id, 'laid_saelred')).toBe(1);
  const halves = instance.entities.with(GroundItem).filter((e) => [R('crown_half_sun'), R('crown_half_moon')].includes(instance.entities.get(e, GroundItem)?.item ?? ''));
  expect(halves).toHaveLength(1);
  expect(barrows.king(instance)).toBe('dead');
  expect(barrows.wake(instance)).toBe(60);
  expect(barrows.kneeling(instance)).toBeUndefined();
});

scenario('without his names Saelred rises again at half health after 30 s, and if something kills him outright he gets up at his coffin (R46)', async (t) => {
  const world = await t.startGame(game, { seed: 8 });
  const stats = world.server.modules.use('stats');
  const flags = world.server.modules.use('flags');
  const barrows = world.server.modules.use('barrows');
  const { bots, instance, saelred, lid } = await atTheLid(world, ['bob'], []);
  const [bob] = bots as [Bot];
  await beatDown(world, saelred);
  expect(barrows.kneeling(instance)?.npc).toBe(saelred);
  // Bob does not know the names: the Lid has nothing for him to say, and nothing happens.
  world.command(`teleport bob ${LID_SPOT.x - 2} ${LID_SPOT.y} -2`);
  await world.advance({ ticks: 2 });
  expect((await bob.intent('dialogue:talk', { entity: lid })).ok).toBe(true);
  expect(barrows.lay(instance, bob.self().id as EntityId)).toBe('no_names');
  await world.advance({ seconds: 29 });
  expect(barrows.kneeling(instance)?.npc).toBe(saelred);
  await world.advance({ seconds: 2 });
  expect(barrows.kneeling(instance)).toBeUndefined();
  const h = stats.resource(saelred, 'health');
  expect((h?.current ?? 0) / (h?.max ?? 1)).toBeCloseTo(0.5, 2);
  expect(bob.heard().some((l) => l.text.includes('rises again'))).toBe(true);
  expect(flags.get(bob.self().id as EntityId, 'laid_saelred')).toBe(0);

  // Killed outright (an admin, a bug, anything): he is back at his coffin's foot within seconds, at half health.
  stats.set(saelred, 'health', 0);
  await world.advance({ seconds: 2 });
  const again = npc(world).list(instance).find((e) => npc(world).npcOf(e) === R('saelred_unburied'));
  if (again === undefined) throw new Error('Saelred stayed dead');
  const h2 = stats.resource(again, 'health');
  expect((h2?.current ?? 0) / (h2?.max ?? 1)).toBeCloseTo(0.5, 2);
  expect(barrows.king(instance)).toBe('risen');
});

const npc = (world: TestWorld) => world.server.modules.use('npc');

scenario("a taker without Saelred's names completes the Laying beside one who has them: both take it from Wenna, both are there when he is laid, both hand it in (#73)", async (t) => {
  const world = await t.startGame(game, { seed: 7 });
  const quests = world.server.modules.use('quests');
  const flags = world.server.modules.use('flags');
  const { bots, instance, saelred, lid } = await atTheLid(world, ['ann', 'bob'], ['ann']);
  const [ann, bob] = bots as [Bot, Bot];
  const wenna = npc(world).list(instance).find((e) => npc(world).npcOf(e) === R('wenna'));
  if (wenna === undefined) throw new Error('Wenna is not at the Lid');
  const talkToWenna = async (b: Bot) => {
    world.command(`teleport ${b.self().name} ${WENNA_SPOT.x + 1} ${WENNA_SPOT.y} -2`);
    await world.advance({ ticks: 2 });
    expect((await b.intent('dialogue:talk', { entity: wenna })).ok).toBe(true);
    await world.advance({ ticks: 1 });
  };
  for (const b of bots) {
    const id = b.self().id as EntityId;
    finishQuest(world, id, R('q_long_barrow'));
    await talkToWenna(b);
    await answer(world, b, "I'll help you lay him.");
    await b.intent('dialogue:close', {});
    expect(quests.state(id, R('q_the_laying'))).toBe('active');
  }
  expect(SAELRED_NAMES.every((f) => flags.get(bob.self().id as EntityId, f) === 0)).toBe(true);

  await beatDown(world, saelred);
  expect((await speak(world, ann, lid)).ok).toBe(true);
  await world.advance({ ticks: 2 });
  for (const b of bots) {
    const id = b.self().id as EntityId;
    expect(quests.state(id, R('q_the_laying'))).toBe('active'); // stage 2: tell Wenna
    await talkToWenna(b);
    expect(quests.state(id, R('q_the_laying'))).toBe('done');
    expect(flags.get(id, 'title_layer_of_kings')).toBe(1);
    await b.intent('dialogue:close', {});
  }
});
