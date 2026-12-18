import type { Bot } from '@flagstone-engine/bots';
import type {} from '@flagstone-engine/dialogue/shared';
import type {} from '@flagstone-engine/flags/shared';
import type {} from '@flagstone-engine/npc/shared';
import type { EntityId } from '@flagstone-engine/schema';
import type { MapInstance } from '@flagstone-engine/sim';
import type {} from '@flagstone-engine/stats/shared';
import type { TestWorld } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { LID_SPOT } from '../map-scripts/long_barrow.ts';
import type {} from '../modules/barrows/shared.ts';
import { party } from './helpers.ts';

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
