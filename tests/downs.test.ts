import { fileURLToPath } from 'node:url';
import { NpcTag } from '@flagstone-engine/npc/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { type MapInstance, Position } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { ADDER_PATCHES, MOUTHS } from '../map-scripts/downs.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

scenario('a Downs adder attacks a taker who comes within 2 tiles; nothing in Marrowby is hostile (R41)', async (t) => {
  const world = await t.startGame(game, { seed: 3 });
  const npc = world.server.modules.use('npc');
  const combat = world.server.modules.use('combat');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;

  const town = world.server.world.instanceOf(id) as MapInstance;
  const townsfolk = npc.list(town);
  expect(townsfolk.map((e) => npc.npcOf(e))).toEqual(expect.arrayContaining([R('brother_amis'), R('old_pell')]));
  for (const e of townsfolk) expect(town.entities.get(e, NpcTag)?.hostile, npc.npcOf(e)).toBe(false);

  const patch = ADDER_PATCHES[0];
  if (patch === undefined) throw new Error('no adders');
  world.command(`teleport ann ${patch.x} ${patch.y + 8} 0 barrowtakers:downs`);
  await ann.waitFor(() => ann.mapId() === R('downs'), { what: 'the Downs' });
  await world.advance({ ticks: 2 });
  const downs = world.server.world.instanceOf(id) as MapInstance;
  const adders = npc.list(downs).filter((e) => npc.npcOf(e) === R('downs_adder'));
  expect(adders.length).toBe(6);
  for (const e of adders) expect(downs.entities.get(e, NpcTag)?.hostile).toBe(true);
  const adder = adders.map((e) => ({ e, p: downs.entities.get(e, Position) })).find(({ p }) => p !== undefined && Math.abs(p.x - patch.x) <= 4)?.e;
  if (adder === undefined) throw new Error('no adder at the first patch');

  // Eight tiles off it has not noticed her; at 2 tiles it strikes.
  expect(combat.target(adder)).toBeNull();
  const q = downs.entities.get(adder, Position) as { x: number; y: number };
  world.command(`teleport ann ${q.x} ${q.y + 2} 0`);
  await world.advance({ seconds: 3 });
  expect(combat.target(adder)).toBe(id);
});

scenario('the mouths of barrows not built yet say "This barrow is not open."', async (t) => {
  const world = await t.startGame(game);
  const ann = await world.bot('ann');
  const mouth = MOUTHS.twinbarrow;
  world.command(`teleport ann ${mouth.x} ${mouth.y + 1} 0 barrowtakers:downs`);
  await ann.waitFor(() => ann.mapId() === R('downs'), { what: 'the Downs' });
  await world.advance({ ticks: 2 });
  await ann.intent('core:moveTo', { x: mouth.x, y: mouth.y, floor: 0 });
  await ann.waitFor(() => ann.heard().some((l) => l.text === 'This barrow is not open.'), { what: 'the closed mouth', timeoutTicks: 40 });
  expect(ann.mapId()).toBe(R('downs'));
});
