import { fileURLToPath } from 'node:url';
import type {} from '@flagstone-engine/flags/shared';
import { GroundItem } from '@flagstone-engine/inventory/shared';
import type {} from '@flagstone-engine/npc/shared';
import type {} from '@flagstone-engine/skills/shared';
import type {} from '@flagstone-engine/stats/shared';
import { type MapInstance, Position } from '@flagstone-engine/sim';
import type {} from '../modules/barrows/shared.ts';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { MOUTHS } from '../map-scripts/downs.ts';
import { ENTRY, GUARDIAN_SPOT, MIRROR_X, MOUTH_TILE, OSRED_THRONE, OSWY_THRONE } from '../map-scripts/twinbarrow.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

scenario("a tier-3 taker walks up to Twinbarrow's door, arrives at its entry, and walks out by its mouth; a tier-2 one is refused", async (t) => {
  const world = await t.startGame(game);
  const [ann, bob] = await world.bots('ann', 'bob');
  if (ann === undefined || bob === undefined) throw new Error('no bots');
  const flags = world.server.modules.use('flags');
  flags.set(ann.self().id as EntityId, 'charter_tier', 3);
  flags.set(bob.self().id as EntityId, 'charter_tier', 2);
  const mouth = MOUTHS.twinbarrow;
  for (const b of [ann, bob]) {
    world.command(`teleport ${b.self().name} ${mouth.x} ${mouth.y + 2} 0 barrowtakers:downs`);
    await b.waitFor(() => b.mapId() === R('downs'), { what: 'the Downs' });
  }
  await world.advance({ ticks: 2 });

  await bob.intent('core:moveTo', { x: mouth.x, y: mouth.y, floor: 0 });
  await bob.waitFor(() => bob.heard().some((l) => l.text.includes('Your charter does not run that far')), { what: 'the refusal', timeoutTicks: 60 });
  expect(bob.mapId()).toBe(R('downs'));
  await bob.intent('core:moveTo', { x: mouth.x + 2, y: mouth.y + 3, floor: 0 });
  await world.advance({ ticks: 20 });

  await ann.intent('core:moveTo', { x: mouth.x, y: mouth.y, floor: 0 });
  await ann.waitFor(() => ann.mapId() === R('twinbarrow'), { what: 'Twinbarrow', timeoutTicks: 60 });
  expect({ x: ann.self().x, y: ann.self().y }).toEqual({ x: ENTRY.x, y: ENTRY.y });
  await ann.intent('core:moveTo', { x: MOUTH_TILE.x, y: MOUTH_TILE.y, floor: 0 });
  await ann.waitFor(() => ann.mapId() === R('downs'), { what: 'out by the mouth', timeoutTicks: 60 });
  expect({ x: ann.self().x, y: ann.self().y }).toEqual({ x: mouth.x, y: mouth.y + 2 });
});

scenario("Twinbarrow's two wings are mirrors: on both floors a tile at x is open exactly when the tile at 64 - x is", async (t) => {
  const world = await t.startGame(game);
  for (const floor of [0, -1]) {
    const rows = world
      .ascii(floor, R('twinbarrow'))
      .split('\n')
      .filter((r) => r.length === 64);
    expect(rows).toHaveLength(48);
    rows.forEach((row, y) => {
      for (let x = 1; x < 64; x++) {
        const twin = 2 * MIRROR_X - x;
        if ((row[x] === '#') !== (row[twin] === '#')) throw new Error(`floor ${floor}: (${x},${y}) and (${twin},${y}) differ`);
      }
    });
  }
});

/** A tier-3 taker in Twinbarrow, standing at `at`, made unkillable; and the barrow's instance. */
async function inside(world: Awaited<ReturnType<Parameters<Parameters<typeof scenario>[1]>[0]['startGame']>>, at = { x: 5, y: 7, floor: 0 }) {
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  world.server.modules.use('flags').set(id, 'charter_tier', 3);
  world.command(`teleport ann ${at.x} ${at.y} ${at.floor} barrowtakers:twinbarrow`);
  await ann.waitFor(() => ann.mapId() === R('twinbarrow'), { what: 'Twinbarrow' });
  const stats = world.server.modules.use('stats');
  stats.addModifier(id, { source: 'test', target: 'health', add: 1_000_000 });
  stats.addModifier(id, { source: 'test', target: 'defense', add: 1_000 });
  stats.restore(id);
  await world.advance({ ticks: 2 });
  return { ann, id, instance: world.server.world.instanceOf(id) as MapInstance };
}

scenario('twin shades come in pairs: every Sleeping spot holds two, and one that rises later brings its twin', async (t) => {
  const world = await t.startGame(game, { seed: 3 });
  const npc = world.server.modules.use('npc');
  const { instance } = await inside(world);
  const shades = () => npc.list(instance).filter((e) => npc.npcOf(e) === R('twin_shade'));
  const spots = (instance.map.entities ?? []).filter((e) => e.type === 'npc_spawner' && (e.props as { npc?: string }).npc === R('twin_shade'));
  expect(spots.length).toBe(8);
  expect(shades()).toHaveLength(16);
  npc.spawn(instance, R('twin_shade'), { x: 32, y: 26, floor: 0 });
  await world.advance({ ticks: 2 });
  expect(shades()).toHaveLength(18);
});

scenario('at Wrath Osred and Oswy rise at their thrones, swap places every 15 s and level their health; only the second death drops the Twin Circlets and sets Wake 60 (R35)', async (t) => {
  const world = await t.startGame(game, { seed: 4 });
  const npc = world.server.modules.use('npc');
  const stats = world.server.modules.use('stats');
  const barrows = world.server.modules.use('barrows');
  const { instance } = await inside(world); // in a vault on floor 0: the kings below have no one to chase
  for (const e of npc.list(instance)) if (npc.npc(npc.npcOf(e) ?? '')?.faction === 'barrow') npc.despawn(e);

  barrows.set(instance, 100);
  const find = (id: string) => npc.list(instance).find((e) => npc.npcOf(e) === R(id));
  const osred = find('osred_risen');
  const oswy = find('oswy_risen');
  if (osred === undefined || oswy === undefined) throw new Error('the twins did not rise');
  const where = (e: EntityId) => {
    const p = instance.entities.get(e, Position);
    return { x: p?.x, y: p?.y, floor: p?.floor };
  };
  expect(where(osred)).toEqual(OSRED_THRONE);
  expect(where(oswy)).toEqual(OSWY_THRONE);
  await world.advance({ seconds: 16.5 });
  expect(where(osred)).toEqual(OSWY_THRONE);
  expect(where(oswy)).toEqual(OSRED_THRONE);

  // Osred falls 40% behind his brother; on his next thought he heals to match.
  const max = stats.resource(osred, 'health')?.max ?? 0;
  stats.set(osred, 'health', Math.round(max * 0.5));
  await world.advance({ seconds: 1 });
  expect((stats.resource(osred, 'health')?.current ?? 0) / max).toBeGreaterThan(0.95);
  // Within 20% they are left alone.
  stats.set(osred, 'health', Math.round(max * 0.85));
  await world.advance({ seconds: 1 });
  expect((stats.resource(osred, 'health')?.current ?? 0) / max).toBeCloseTo(0.85, 2);

  const circlets = () => instance.entities.with(GroundItem).filter((e) => instance.entities.get(e, GroundItem)?.item === R('twin_circlets'));
  stats.set(oswy, 'health', 0);
  await world.advance({ ticks: 2 });
  expect(circlets()).toHaveLength(0);
  expect(barrows.king(instance)).toBe('risen');
  expect(barrows.wake(instance)).toBe(100);
  stats.set(osred, 'health', 0);
  await world.advance({ ticks: 2 });
  expect(circlets()).toHaveLength(1);
  expect(barrows.king(instance)).toBe('dead');
  expect(barrows.wake(instance)).toBe(60);
});

scenario("the Twin Guardian's Swap trades places with the nearest twin shade", async (t) => {
  const world = await t.startGame(game, { seed: 5 });
  const npc = world.server.modules.use('npc');
  const skills = world.server.modules.use('skills');
  const { instance } = await inside(world);
  for (const e of npc.list(instance)) if (npc.npc(npc.npcOf(e) ?? '')?.faction === 'barrow') npc.despawn(e);
  const guardian = npc.spawn(instance, R('twin_guardian'), GUARDIAN_SPOT);
  if (guardian === null) throw new Error('no guardian');
  await world.advance({ ticks: 2 });
  const [a] = npc.list(instance).filter((e) => npc.npcOf(e) === R('twin_shade'));
  expect(a).toBeUndefined();
  npc.spawn(instance, R('twin_shade'), { x: GUARDIAN_SPOT.x + 6, y: GUARDIAN_SPOT.y, floor: -1 });
  await world.advance({ ticks: 2 });
  const shades = npc.list(instance).filter((e) => npc.npcOf(e) === R('twin_shade'));
  const before = new Map(shades.map((s) => [s, { ...instance.entities.get(s, Position) }]));
  const g0 = { ...instance.entities.get(guardian, Position) };
  expect(skills.use(guardian, R('twin_swap'), { x: g0.x ?? 0, y: g0.y ?? 0 }, { learned: false }).ok).toBe(true);
  await world.advance({ ticks: 2 });
  const g1 = instance.entities.get(guardian, Position);
  const moved = shades.find((s) => instance.entities.get(s, Position)?.x === g0.x && instance.entities.get(s, Position)?.y === g0.y);
  expect(moved).toBeDefined();
  expect({ x: g1?.x, y: g1?.y }).toEqual({ x: before.get(moved as EntityId)?.x, y: before.get(moved as EntityId)?.y });
});
