import { fileURLToPath } from 'node:url';
import { OpenDialogue } from '@flagstone-engine/dialogue/shared';
import type {} from '@flagstone-engine/flags/shared';
import type {} from '@flagstone-engine/npc/shared';
import type { EntityId } from '@flagstone-engine/schema';
import type { MapInstance } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { SHRINE, WENNA_SPOT } from '../map-scripts/ashbarrow.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

scenario('Wenna is not at her shrine until a taker reaches it; then she sits by her altar and talks, and cannot be harmed', async (t) => {
  const world = await t.startGame(game);
  const npc = world.server.modules.use('npc');
  const combat = world.server.modules.use('combat');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  world.server.modules.use('flags').set(id, 'charter_tier', 2);
  world.command(`teleport ann 20 19 -1 barrowtakers:ashbarrow`);
  await ann.waitFor(() => ann.mapId() === R('ashbarrow'), { what: 'Ashbarrow' });
  await world.advance({ ticks: 2 });
  const instance = world.server.world.instanceOf(id) as MapInstance;
  for (const e of npc.list(instance)) if (npc.npc(npc.npcOf(e) ?? '')?.faction === 'barrow') npc.despawn(e);
  const wenna = () => npc.list(instance).find((e) => npc.npcOf(e) === R('wenna'));
  expect(wenna()).toBeUndefined();

  expect(await ann.moveTo(SHRINE.x, SHRINE.y, -1)).toEqual({ ok: true });
  await world.advance({ ticks: 2 });
  const her = wenna();
  if (her === undefined) throw new Error('Wenna did not appear');
  expect(ann.see(her)).toMatchObject({ x: WENNA_SPOT.x, y: WENNA_SPOT.y });
  expect(ann.heard().some((l) => l.text.includes('a woman is sitting there'))).toBe(true);

  // Only one Wenna, however often the shrine is walked over.
  await ann.moveTo(SHRINE.x + 1, SHRINE.y, -1);
  await ann.moveTo(SHRINE.x, SHRINE.y, -1);
  await world.advance({ ticks: 2 });
  expect(npc.list(instance).filter((e) => npc.npcOf(e) === R('wenna'))).toHaveLength(1);

  expect(await ann.moveTo(WENNA_SPOT.x, WENNA_SPOT.y + 1, -1)).toEqual({ ok: true });
  expect((await ann.intent('dialogue:talk', { entity: her })).ok).toBe(true);
  await world.advance({ ticks: 1 });
  const open = instance.entities.get(id, OpenDialogue);
  expect(open?.text).toContain('I am Wenna');
  expect(combat.setTarget(id, her)).toBe(false);
});
