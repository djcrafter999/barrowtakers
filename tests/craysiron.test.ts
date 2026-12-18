import { fileURLToPath } from 'node:url';
import type {} from '@flagstone-engine/flags/shared';
import type {} from '@flagstone-engine/inventory/shared';
import type {} from '@flagstone-engine/npc/shared';
import type {} from '@flagstone-engine/quests/shared';
import type { EntityId } from '@flagstone-engine/schema';
import type { MapInstance } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { ENTRY } from '../map-scripts/houndbarrow.ts';
import { CRAY } from '../map-scripts/marrowby.ts';
import { answer, finishQuest, talkTo } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

scenario('Teeth for the Forge: eight barrow-hounds give eight teeth (and no ninth), and Cray takes them for an iron cap and 400 XP', async (t) => {
  const world = await t.startGame(game);
  const quests = world.server.modules.use('quests');
  const inventory = world.server.modules.use('inventory');
  const npc = world.server.modules.use('npc');
  const stats = world.server.modules.use('stats');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  world.server.modules.use('flags').set(id, 'charter_tier', 2);
  finishQuest(world, id, R('q_downs_remember'));

  await talkTo(world, ann, R('tobin_cray'), CRAY);
  await answer(world, ann, 'You said hound teeth temper well.');
  expect(quests.state(id, R('q_crays_iron'))).toBe('active');
  await ann.intent('dialogue:close', {});

  world.command(`teleport ann ${ENTRY.x} ${ENTRY.y} 0 barrowtakers:houndbarrow`);
  await ann.waitFor(() => ann.mapId() === R('houndbarrow'), { what: 'Houndbarrow' });
  await world.advance({ ticks: 2 });
  const instance = world.server.world.instanceOf(id) as MapInstance;
  for (const e of npc.list(instance)) if (npc.npc(npc.npcOf(e) ?? '')?.faction === 'barrow') npc.despawn(e);
  for (let i = 0; i < 9; i++) {
    const hound = npc.spawn(instance, R('barrow_hound'), { x: ENTRY.x + 3, y: ENTRY.y, floor: 0 });
    if (hound === null) throw new Error('no hound');
    stats.set(hound, 'health', 0);
    await world.advance({ ticks: 2 });
    expect(inventory.count(id, R('hound_tooth'))).toBe(Math.min(i + 1, 8));
  }

  const xp = stats.xp(id);
  await talkTo(world, ann, R('tobin_cray'), CRAY);
  expect(quests.state(id, R('q_crays_iron'))).toBe('done');
  expect(inventory.count(id, R('hound_tooth'))).toBe(0);
  expect(inventory.count(id, R('iron_cap'))).toBe(1);
  expect(stats.xp(id) > xp || stats.level(id) > 1).toBe(true);
});
