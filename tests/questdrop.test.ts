import { fileURLToPath } from 'node:url';
import type {} from '@flagstone-engine/flags/shared';
import type {} from '@flagstone-engine/inventory/shared';
import type {} from '@flagstone-engine/npc/shared';
import type {} from '@flagstone-engine/quests/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { type MapInstance, Position } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { HASKET_SEAL } from '../map-scripts/ashbarrow.ts';
import type {} from '../modules/barrows/shared.ts';
import { QUENNELL } from '../map-scripts/marrowby.ts';
import { finishQuest, party, talkTo } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

scenario('of two party takers who break the Hasket vault seal, only the one with q_hasket_ledger gets the ledger; the seal wakes the barrow by 4', async (t) => {
  const world = await t.startGame(game);
  const quests = world.server.modules.use('quests');
  const inventory = world.server.modules.use('inventory');
  const npc = world.server.modules.use('npc');
  const stats = world.server.modules.use('stats');
  const [ann, bob] = await world.bots('ann', 'bob');
  await party(world, ann, bob);
  const annId = ann.self().id as EntityId;
  const bobId = bob.self().id as EntityId;
  for (const id of [annId, bobId]) world.server.modules.use('flags').set(id, 'charter_tier', 2);
  finishQuest(world, annId, R('q_downs_remember'));
  expect(quests.start(annId, R('q_hasket_ledger')).ok).toBe(true);

  for (const [b, dx] of [[ann, 0], [bob, 1]] as const) {
    world.command(`teleport ${b.self().name} ${HASKET_SEAL.x - 2 - dx} ${HASKET_SEAL.y} -1 barrowtakers:ashbarrow`);
    await b.waitFor(() => b.mapId() === R('ashbarrow'), { what: 'Ashbarrow' });
  }
  await world.advance({ ticks: 2 });
  const instance = world.server.world.instanceOf(annId) as MapInstance;
  expect(world.server.world.instanceOf(bobId)).toBe(instance);
  for (const e of npc.list(instance)) if (npc.npc(npc.npcOf(e) ?? '')?.faction === 'barrow') npc.despawn(e);
  const seal = npc.list(instance).find((e) => npc.npcOf(e) === R('hasket_seal'));
  if (seal === undefined) throw new Error('no Hasket seal');
  expect(instance.entities.get(seal, Position)).toMatchObject(HASKET_SEAL);
  const wake = world.server.modules.use('barrows').wake(instance) ?? 0;

  stats.set(seal, 'health', 0);
  await world.advance({ ticks: 2 });
  expect(inventory.count(annId, R('hasket_ledger'))).toBe(1);
  expect(inventory.count(bobId, R('hasket_ledger'))).toBe(0);
  expect(ann.heard().some((l) => l.text === 'You find The Hasket Ledger.')).toBe(true);
  expect(quests.state(annId, R('q_hasket_ledger'))).toBe('active');
  expect(world.server.modules.use('barrows').wake(instance)).toBeGreaterThanOrEqual(wake + 4);

  // Quennell reads it, keeps it, and pays.
  const money = inventory.currency(annId);
  await talkTo(world, ann, R('ilberd_quennell'), QUENNELL);
  expect(quests.state(annId, R('q_hasket_ledger'))).toBe('done');
  expect(inventory.count(annId, R('hasket_ledger'))).toBe(0);
  expect(world.server.modules.use('flags').get(annId, 'read_ledger')).toBe(1);
  expect(inventory.currency(annId)).toBe(money + 200);
});
