import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Target } from '@flagstone-engine/combat/shared';
import { GroundItem } from '@flagstone-engine/inventory/shared';
import type {} from '@flagstone-engine/npc/shared';
import type { EntityId } from '@flagstone-engine/schema';
import type {} from '@flagstone-engine/skills/shared';
import type {} from '@flagstone-engine/stats/shared';
import { Position } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { enterBrinebarrow, party } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const BRINE_RELICS = ['brine_torc', 'gull_brooch', 'whalebone_comb', 'drowned_cup', 'sea_glass_eye'].map((r) => `barrowtakers:${r}`);

scenario('a brine-wight aggroes at 5 tiles, casts Grasp, and its killer gets 18 XP (R47)', async (t) => {
  const world = await t.startGame(game, { seed: 1 });
  const npc = world.server.modules.use('npc');
  const stats = world.server.modules.use('stats');
  const skills = world.server.modules.use('skills');
  const ann = await world.bot('ann');
  await enterBrinebarrow(world, ann);
  const me = ann.self().id as EntityId;
  const instance = world.server.world.instanceOf(me);
  if (instance === undefined) throw new Error('no instance');
  // Six tiles away it stays put; one step closer and it comes.
  const wight = npc.spawn(instance, 'barrowtakers:brine_wight', { x: 24, y: 30, floor: 0 });
  if (wight === null) throw new Error('no room for the wight');
  await world.advance({ seconds: 2 });
  expect(npc.state(wight)).not.toBe('chase');
  world.command('teleport ann 24 35 0'); // a step closer (a walk can be cut short by a crab)
  await ann.waitFor(() => npc.state(wight) === 'chase', { what: 'the wight to aggro', timeoutTicks: 40 });
  expect(instance.entities.get(wight, Target)?.entity).toBe(me);
  await ann.waitFor(() => skills.statuses(me).some((s) => s.id === 'barrowtakers:chilled'), {
    what: 'Grasp of the Dead',
    timeoutTicks: 400,
  });
  // Finish it off.
  stats.set(wight, 'health', 1);
  stats.restore(me);
  await ann.intent('combat:target', { entity: wight });
  await ann.waitFor(() => npc.state(wight) === 'dead' || npc.state(wight) === undefined, { what: 'the kill', timeoutTicks: 200 });
  expect(stats.xp(me)).toBe(18);
});

scenario("breaking a cist drops one Brinebarrow relic owned by the breaker's party", async (t) => {
  const world = await t.startGame(game, { seed: 2 });
  const npc = world.server.modules.use('npc');
  const [ann, bob] = await world.bots('ann', 'bob');
  await party(world, ann, bob);
  await enterBrinebarrow(world, ann);
  await enterBrinebarrow(world, bob);
  const instance = world.server.world.instanceOf(ann.self().id as EntityId);
  if (instance === undefined) throw new Error('no instance');
  const cist = npc.spawn(instance, 'barrowtakers:cist_brine', { x: 21, y: 35, floor: 0 });
  if (cist === null) throw new Error('no room for the cist');
  world.command('teleport ann 22 35 0'); // a walk can be cut short by a crab
  await world.advance({ ticks: 2 });
  await ann.intent('combat:target', { entity: cist });
  await ann.waitFor(() => npc.state(cist) === 'dead' || npc.state(cist) === undefined, { what: 'the cist to break', timeoutTicks: 200 });
  await world.advance({ ticks: 2 });
  const relics = instance.entities
    .with(GroundItem)
    .map((e) => instance.entities.get(e, GroundItem))
    .filter((g) => g?.item !== null && BRINE_RELICS.includes(g?.item ?? ''));
  expect(relics).toHaveLength(1);
  expect(relics[0]?.owners.length).toBeGreaterThan(0);
  for (const owner of relics[0]?.owners ?? []) expect(['ann', 'bob']).toContain(owner);
});

scenario('every kind of cist is gone 1 s after it breaks; other corpses stay 3 s', async (t) => {
  const world = await t.startGame(game, { seed: 3 });
  const npc = world.server.modules.use('npc');
  const combat = world.server.modules.use('combat');
  const ann = await world.bot('ann');
  await enterBrinebarrow(world, ann);
  const instance = world.server.world.instanceOf(ann.self().id as EntityId);
  if (instance === undefined) throw new Error('no instance');
  const kinds = readdirSync(new URL('../content/npcs', import.meta.url))
    .filter((f) => f.startsWith('cist_'))
    .map((f) => `barrowtakers:${f.replace('.json', '')}`);
  expect(kinds).toHaveLength(7);
  const kill = (id: string): EntityId => {
    const e = npc.spawn(instance, id, { x: 21, y: 35, floor: 0 });
    if (e === null) throw new Error(`no room for ${id}`);
    combat.damage(null, e, 10_000);
    return e;
  };
  const cists = kinds.map(kill);
  const wight = kill('barrowtakers:brine_wight');
  const left = () => cists.filter((e) => npc.state(e) === 'dead').length;
  await world.advance({ ms: 900 });
  expect(left()).toBe(kinds.length);
  await world.advance({ ms: 200 });
  expect(left()).toBe(0);
  expect(cists.filter((e) => instance.entities.has(e, Position))).toHaveLength(0);
  await world.advance({ ms: 1700 });
  expect(npc.state(wight)).toBe('dead');
  await world.advance({ ms: 400 });
  expect(npc.state(wight)).toBeUndefined();
});
