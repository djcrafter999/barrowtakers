import { fileURLToPath } from 'node:url';
import { GroundItem } from '@flagstone-engine/inventory/shared';
import type {} from '@flagstone-engine/npc/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { unkillable } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const BAND = [23, 24, 25].map((x) => ({ x, y: 27 }));

scenario('at Wake 100 Hrothmund rises and earthfall seals the way out for 90 s (R35)', async (t) => {
  const { world, ann, instance, barrows } = await unkillable(t, game);
  const npc = world.server.modules.use('npc');
  const kings = () => npc.list(instance).filter((e) => npc.npcOf(e) === 'barrowtakers:hrothmund_risen' && npc.state(e) !== 'dead');
  expect(await ann.moveTo(24, 22)).toEqual({ ok: true }); // the great hall, north of the band
  for (const b of BAND) expect(instance.isFree(b.x, b.y, 0)).toBe(true);
  barrows.set(instance, 100);
  expect(kings()).toHaveLength(1);
  expect(barrows.sealed(instance)).toBe(true);
  for (const b of BAND) expect(instance.isFree(b.x, b.y, 0)).toBe(false);
  await world.advance({ seconds: 89 });
  for (const b of BAND) expect(instance.isFree(b.x, b.y, 0)).toBe(false);
  await world.advance({ seconds: 1.5 });
  expect(barrows.sealed(instance)).toBe(false);
  for (const b of BAND) expect(instance.isFree(b.x, b.y, 0)).toBe(true);
  // The way to the mouth is open again. (Clear the dead first, so a crowd of them cannot block the walk.)
  for (const e of npc.list(instance)) if (npc.npc(npc.npcOf(e) ?? '')?.faction === 'barrow') npc.despawn(e);
  await ann.intent('core:moveTo', { x: 24, y: 38, floor: 0 });
  await ann.waitFor(() => ann.mapId() === 'barrowtakers:downs', { what: 'the way out', timeoutTicks: 200 });
});

scenario("killing Hrothmund drops the Salt-King's Helm, sets Wake 60, and he never rises again (R35)", async (t) => {
  const { world, instance, barrows } = await unkillable(t, game);
  const npc = world.server.modules.use('npc');
  const kings = () => npc.list(instance).filter((e) => npc.npcOf(e) === 'barrowtakers:hrothmund_risen' && npc.state(e) !== 'dead');
  barrows.set(instance, 100);
  const [king] = kings();
  if (king === undefined) throw new Error('no king');
  world.server.modules.use('stats').set(king as EntityId, 'health', 0);
  await world.advance({ ticks: 2 });
  expect(barrows.king(instance)).toBe('dead');
  expect(barrows.wake(instance)).toBe(60);
  const helms = instance.entities.with(GroundItem).filter((e) => instance.entities.get(e, GroundItem)?.item === 'barrowtakers:hrothmund_helm');
  expect(helms).toHaveLength(1);
  barrows.set(instance, 100);
  await world.advance({ seconds: 3 });
  expect(kings()).toHaveLength(0);
});
