import { fileURLToPath } from 'node:url';
import type {} from '@flagstone-engine/flags/shared';
import { GroundItem } from '@flagstone-engine/inventory/shared';
import type {} from '@flagstone-engine/npc/shared';
import { type MapInstance, Position } from '@flagstone-engine/sim';
import type {} from '../modules/barrows/shared.ts';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { MOUTHS } from '../map-scripts/downs.ts';
import { ENTRY, MOUTH_TILE, THRONE_SPOT } from '../map-scripts/houndbarrow.ts';
import { party } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

scenario('a tier-2 taker walks up the road into Houndbarrow, arrives at its entry, and walks out by its mouth', async (t) => {
  const world = await t.startGame(game);
  const ann = await world.bot('ann');
  world.server.modules.use('flags').set(ann.self().id as EntityId, 'charter_tier', 2);
  const mouth = MOUTHS.houndbarrow;
  world.command(`teleport ann ${mouth.x} ${mouth.y + 2} 0 barrowtakers:downs`);
  await ann.waitFor(() => ann.mapId() === R('downs'), { what: 'the Downs' });
  await world.advance({ ticks: 2 });
  await ann.intent('core:moveTo', { x: mouth.x, y: mouth.y, floor: 0 });
  await ann.waitFor(() => ann.mapId() === R('houndbarrow'), { what: 'Houndbarrow', timeoutTicks: 60 });
  expect({ x: ann.self().x, y: ann.self().y }).toEqual({ x: ENTRY.x, y: ENTRY.y });
  await ann.intent('core:moveTo', { x: MOUTH_TILE.x, y: MOUTH_TILE.y, floor: 0 });
  await ann.waitFor(() => ann.mapId() === R('downs'), { what: 'out by the mouth', timeoutTicks: 60 });
  expect({ x: ann.self().x, y: ann.self().y }).toEqual({ x: mouth.x, y: mouth.y + 2 });
});

scenario('kennel bars stop a taker but not their sight: the pens are entered only by their gaps', async (t) => {
  const world = await t.startGame(game);
  const ascii = world.ascii(0, R('houndbarrow')).split('\n');
  // Row 24 is the barred front of the north pens: walls except one gap per pen and the way north.
  const gaps = [...(ascii[24] ?? '')].flatMap((c, x) => (c === '.' ? [x] : []));
  expect(gaps).toEqual([5, 13, 21, 26, 27, 28, 29, 30, 35, 43, 50]);
});

scenario('at Wrath Cyneward rises on the Kennel Throne, howls up two hounds, charges the weakest taker, and drops his spear (R35)', async (t) => {
  const world = await t.startGame(game, { seed: 5 });
  const stats = world.server.modules.use('stats');
  const npc = world.server.modules.use('npc');
  const combat = world.server.modules.use('combat');
  const barrows = world.server.modules.use('barrows');
  const [ann, bob] = await world.bots('ann', 'bob');
  await party(world, ann, bob);
  const mouth = MOUTHS.houndbarrow;
  for (const b of [ann, bob]) {
    const id = b.self().id as EntityId;
    world.server.modules.use('flags').set(id, 'charter_tier', 2);
    world.command(`teleport ${b.self().name} ${mouth.x} ${mouth.y + 2} 0 barrowtakers:downs`);
    await b.waitFor(() => b.mapId() === R('downs'), { what: 'the Downs' });
    await world.advance({ ticks: 2 });
    await b.intent('core:moveTo', { x: mouth.x, y: mouth.y, floor: 0 });
    await b.waitFor(() => b.mapId() === R('houndbarrow'), { what: 'Houndbarrow', timeoutTicks: 60 });
    stats.addModifier(id, { source: 'test', target: 'health', add: 1_000_000 });
    stats.addModifier(id, { source: 'test', target: 'defense', add: 1_000 });
    stats.restore(id);
  }
  const annId = ann.self().id as EntityId;
  const bobId = bob.self().id as EntityId;
  const instance = world.server.world.instanceOf(annId) as MapInstance;
  for (const e of npc.list(instance)) if (npc.npc(npc.npcOf(e) ?? '')?.faction === 'barrow') npc.despawn(e);

  // Ann stands near the throne, Bob farther off; Bob has the least health.
  world.command(`teleport ann ${THRONE_SPOT.x} ${THRONE_SPOT.y + 4} -1`);
  world.command(`teleport bob ${THRONE_SPOT.x - 9} ${THRONE_SPOT.y + 4} -1`);
  await world.advance({ ticks: 2 });
  stats.set(bobId, 'health', 500_000);
  const hounds = () => npc.list(instance).filter((e) => npc.npcOf(e) === R('barrow_hound'));
  barrows.set(instance, 100);
  const lord = npc.list(instance).find((e) => npc.npcOf(e) === R('cyneward_risen'));
  if (lord === undefined) throw new Error('Cyneward did not rise');
  expect(instance.entities.get(lord, Position)).toMatchObject(THRONE_SPOT);

  await ann.waitFor(() => hounds().length >= 2, { what: 'the howl', timeoutTicks: 100 });
  expect(hounds()).toHaveLength(2);
  const l = instance.entities.get(lord, Position) as { x: number; y: number };
  const b = instance.entities.get(bobId, Position) as { x: number; y: number };
  expect(Math.max(Math.abs(l.x - b.x), Math.abs(l.y - b.y))).toBe(1); // he charged Bob, the weakest
  expect(combat.target(lord)).toBe(bobId);

  stats.set(lord, 'health', 0);
  await world.advance({ ticks: 2 });
  expect(barrows.king(instance)).toBe('dead');
  expect(barrows.wake(instance)).toBe(60);
  const spears = instance.entities.with(GroundItem).filter((e) => instance.entities.get(e, GroundItem)?.item === R('cyneward_spear'));
  expect(spears).toHaveLength(1);
});

scenario('a barrow hound bites and its wound bleeds 2 every 2 s per stack, up to 3 stacks', async (t) => {
  const world = await t.startGame(game, { seed: 3 });
  const skills = world.server.modules.use('skills');
  const stats = world.server.modules.use('stats');
  const npc = world.server.modules.use('npc');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  stats.addModifier(id, { source: 'test', target: 'health', add: 1_000 });
  stats.restore(id);
  const instance = world.server.world.instanceOf(id) as MapInstance;
  const me = ann.self();
  const hound = npc.spawn(instance, R('barrow_hound'), { x: me.x + 1, y: me.y, floor: 0 });
  if (hound === null) throw new Error('no hound');
  expect(skills.use(hound, R('hound_bite'), { entity: id }, { learned: false }).ok).toBe(true);
  await world.advance({ ticks: 1 });
  const bleeding = () => skills.statuses(id).find((s) => s.id === R('bleeding'))?.stacks ?? 0;
  expect(bleeding()).toBe(1);
  npc.despawn(hound);
  for (let i = 0; i < 3; i++) skills.applyStatus(id, R('bleeding'));
  expect(bleeding()).toBe(3);
  stats.addModifier(id, { source: 'test', target: 'defense', add: -stats.value(id, 'defense') }); // the bare wound
  const before = stats.resource(id, 'health')?.current ?? 0;
  await world.advance({ ms: 2000 });
  expect(before - (stats.resource(id, 'health')?.current ?? 0)).toBe(6);
});
