import { fileURLToPath } from 'node:url';
import type {} from '@flagstone-engine/flags/shared';
import { NpcTag } from '@flagstone-engine/npc/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { type MapInstance, Position } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { ADDER_PATCHES, BEFORE_BRINEBARROW, BRINEBARROW_MOUTH, MOUTHS } from '../map-scripts/downs.ts';
import type {} from '../modules/barrows/shared.ts';
import { party } from './helpers.ts';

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
  world.server.modules.use('flags').set(ann.self().id as EntityId, 'charter_tier', 3);
  const mouth = MOUTHS.twinbarrow;
  world.command(`teleport ann ${mouth.x} ${mouth.y + 1} 0 barrowtakers:downs`);
  await ann.waitFor(() => ann.mapId() === R('downs'), { what: 'the Downs' });
  await world.advance({ ticks: 2 });
  await ann.intent('core:moveTo', { x: mouth.x, y: mouth.y, floor: 0 });
  await ann.waitFor(() => ann.heard().some((l) => l.text === 'This barrow is not open.'), { what: 'the closed mouth', timeoutTicks: 40 });
  expect(ann.mapId()).toBe(R('downs'));
});

scenario('a taker without a charter is refused at the Brinebarrow mouth with the R40 line, while their chartered party member goes in (R40)', async (t) => {
  const world = await t.startGame(game);
  const flags = world.server.modules.use('flags');
  const [ann, bob] = await world.bots('ann', 'bob');
  await party(world, ann, bob);
  flags.set(bob.self().id as EntityId, 'charter_tier', 1);
  for (const b of [ann, bob]) world.command(`teleport ${b.self().name} ${BEFORE_BRINEBARROW.x + (b === ann ? 0 : 1)} ${BEFORE_BRINEBARROW.y} 0 barrowtakers:downs`);
  await ann.waitFor(() => ann.mapId() === R('downs') && bob.mapId() === R('downs'), { what: 'the Downs' });
  await world.advance({ ticks: 2 });

  await ann.intent('core:moveTo', { ...BRINEBARROW_MOUTH, floor: 0 });
  await ann.waitFor(() => ann.heard().some((l) => l.text === 'Your charter does not run that far, taker.'), { what: 'the refusal', timeoutTicks: 40 });
  expect(ann.mapId()).toBe(R('downs'));
  await ann.intent('core:moveTo', { x: BEFORE_BRINEBARROW.x - 1, y: BEFORE_BRINEBARROW.y, floor: 0 });
  await world.advance({ seconds: 1 });

  await bob.intent('core:moveTo', { ...BRINEBARROW_MOUTH, floor: 0 });
  await bob.waitFor(() => bob.mapId() === R('brinebarrow'), { what: 'Brinebarrow', timeoutTicks: 40 });
  expect(bob.heard().some((l) => l.text.includes('charter'))).toBe(false);
  expect(world.server.modules.use('barrows').config.charterRefused).toBe('Your charter does not run that far, taker.');
});

scenario('a tier-1 taker is refused at the Houndbarrow mouth with the R40 line; a tier-2 taker goes in (R40)', async (t) => {
  const world = await t.startGame(game);
  const flags = world.server.modules.use('flags');
  const [ann, bob] = await world.bots('ann', 'bob');
  flags.set(ann.self().id as EntityId, 'charter_tier', 1);
  flags.set(bob.self().id as EntityId, 'charter_tier', 2);
  const mouth = MOUTHS.houndbarrow;
  world.command(`teleport ann ${mouth.x} ${mouth.y + 1} 0 barrowtakers:downs`);
  await ann.waitFor(() => ann.mapId() === R('downs'), { what: 'the Downs' });
  await world.advance({ ticks: 2 });
  await ann.intent('core:moveTo', { x: mouth.x, y: mouth.y, floor: 0 });
  await ann.waitFor(() => ann.heard().length > 0, { what: 'the mouth to answer', timeoutTicks: 40 });
  await ann.intent('core:moveTo', { x: mouth.x + 1, y: mouth.y + 2, floor: 0 });
  await world.advance({ seconds: 1 });
  expect(ann.heard().map((l) => l.text)).toContain('Your charter does not run that far, taker.');
  expect(ann.mapId()).toBe(R('downs'));

  world.command(`teleport bob ${mouth.x} ${mouth.y + 1} 0 barrowtakers:downs`);
  await bob.waitFor(() => bob.mapId() === R('downs'), { what: 'the Downs' });
  await world.advance({ ticks: 2 });
  await bob.intent('core:moveTo', { x: mouth.x, y: mouth.y, floor: 0 });
  await bob.waitFor(() => bob.mapId() === R('houndbarrow'), { what: 'Houndbarrow', timeoutTicks: 40 });
  expect(bob.heard().map((l) => l.text)).not.toContain('Your charter does not run that far, taker.');
});
