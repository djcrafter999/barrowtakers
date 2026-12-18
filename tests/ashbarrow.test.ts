import { fileURLToPath } from 'node:url';
import type {} from '@flagstone-engine/flags/shared';
import { GroundItem } from '@flagstone-engine/inventory/shared';
import type {} from '@flagstone-engine/npc/shared';
import { SkillLanded } from '@flagstone-engine/skills/shared';
import { type MapInstance, Position } from '@flagstone-engine/sim';
import type {} from '../modules/barrows/shared.ts';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { MOUTHS } from '../map-scripts/downs.ts';
import { ENTRY, MOUTH_TILE, THRONE_SPOT } from '../map-scripts/ashbarrow.ts';
import { party } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

scenario('a tier-2 taker walks up to Ashbarrow\'s door, arrives at its entry, and walks out by its mouth', async (t) => {
  const world = await t.startGame(game);
  const ann = await world.bot('ann');
  world.server.modules.use('flags').set(ann.self().id as EntityId, 'charter_tier', 2);
  const mouth = MOUTHS.ashbarrow;
  world.command(`teleport ann ${mouth.x} ${mouth.y + 2} 0 barrowtakers:downs`);
  await ann.waitFor(() => ann.mapId() === R('downs'), { what: 'the Downs' });
  await world.advance({ ticks: 2 });
  await ann.intent('core:moveTo', { x: mouth.x, y: mouth.y, floor: 0 });
  await ann.waitFor(() => ann.mapId() === R('ashbarrow'), { what: 'Ashbarrow', timeoutTicks: 60 });
  expect({ x: ann.self().x, y: ann.self().y }).toEqual({ x: ENTRY.x, y: ENTRY.y });
  await ann.intent('core:moveTo', { x: MOUTH_TILE.x, y: MOUTH_TILE.y, floor: 0 });
  await ann.waitFor(() => ann.mapId() === R('downs'), { what: 'out by the mouth', timeoutTicks: 60 });
  expect({ x: ann.self().x, y: ann.self().y }).toEqual({ x: mouth.x, y: mouth.y + 2 });
});

scenario('ash slows a taker: six tiles of ash take a quarter longer than six of swept floor', async (t) => {
  const world = await t.startGame(game);
  const ann = await world.bot('ann');
  world.server.modules.use('flags').set(ann.self().id as EntityId, 'charter_tier', 2);
  const walk = async (from: { x: number; y: number }, to: { x: number; y: number }) => {
    world.command(`teleport ann ${from.x} ${from.y} -1 barrowtakers:ashbarrow`);
    await ann.waitFor(() => ann.mapId() === R('ashbarrow') && ann.self().x === from.x && ann.self().y === from.y, { what: 'the start' });
    await world.advance({ ticks: 2 });
    let ticks = 0;
    await ann.intent('core:moveTo', { x: to.x, y: to.y, floor: -1 });
    while (ann.self().x !== to.x || ann.self().y !== to.y) {
      await world.advance({ ticks: 1 });
      if (++ticks > 400) throw new Error('never arrived');
    }
    return ticks;
  };
  const swept = await walk({ x: 22, y: 19 }, { x: 28, y: 19 }); // the guardian hall's swept middle
  const ash = await walk({ x: 30, y: 23 }, { x: 36, y: 23 }); // its ash-deep edge
  expect(ash / swept).toBeGreaterThan(1.15);
  expect(ash / swept).toBeLessThan(1.35);
});

scenario('at Wrath Eadric rises at the Hearth Throne, his ash burst burns three takers in its circle, and he drops the Ashhand Gauntlet (R35)', async (t) => {
  const world = await t.startGame(game, { seed: 5 });
  const stats = world.server.modules.use('stats');
  const skills = world.server.modules.use('skills');
  const npc = world.server.modules.use('npc');
  const barrows = world.server.modules.use('barrows');
  const bots = await world.bots('ann', 'bob', 'cal');
  const [ann, bob, cal] = bots as [(typeof bots)[0], (typeof bots)[0], (typeof bots)[0]];
  await party(world, ann, bob, cal);
  const mouth = MOUTHS.ashbarrow;
  for (const b of bots) {
    const id = b.self().id as EntityId;
    world.server.modules.use('flags').set(id, 'charter_tier', 2);
    world.command(`teleport ${b.self().name} ${mouth.x} ${mouth.y + 2} 0 barrowtakers:downs`);
    await b.waitFor(() => b.mapId() === R('downs'), { what: 'the Downs' });
    await world.advance({ ticks: 2 });
    await b.intent('core:moveTo', { x: mouth.x, y: mouth.y, floor: 0 });
    await b.waitFor(() => b.mapId() === R('ashbarrow'), { what: 'Ashbarrow', timeoutTicks: 60 });
    stats.addModifier(id, { source: 'test', target: 'health', add: 1_000_000 });
    stats.addModifier(id, { source: 'test', target: 'defense', add: 1_000 });
    stats.restore(id);
  }
  const ids = bots.map((b) => b.self().id as EntityId);
  const instance = world.server.world.instanceOf(ids[0] as EntityId) as MapInstance;
  for (const e of npc.list(instance)) if (npc.npc(npc.npcOf(e) ?? '')?.faction === 'barrow') npc.despawn(e);
  // Three takers shoulder to shoulder, five tiles below the throne.
  bots.forEach((b, i) => world.command(`teleport ${b.self().name} ${THRONE_SPOT.x - 1 + i} ${THRONE_SPOT.y + 5} -1`));
  await world.advance({ ticks: 2 });

  const landed: { skill: string; targets: readonly number[] }[] = [];
  instance.events.on(SkillLanded, (e) => landed.push(e));
  barrows.set(instance, 100);
  const eadric = npc.list(instance).find((e) => npc.npcOf(e) === R('eadric_risen'));
  if (eadric === undefined) throw new Error('Eadric did not rise');
  expect(instance.entities.get(eadric, Position)).toMatchObject(THRONE_SPOT);
  await ann.waitFor(() => landed.some((l) => l.skill === R('ash_burst')), { what: 'the ash burst', timeoutTicks: 200 });
  const burst = landed.find((l) => l.skill === R('ash_burst'));
  for (const id of ids) {
    expect(burst?.targets).toContain(id);
    expect(skills.statuses(id).some((s) => s.id === R('burning'))).toBe(true);
  }

  stats.set(eadric, 'health', 0);
  await world.advance({ ticks: 2 });
  expect(barrows.king(instance)).toBe('dead');
  expect(barrows.wake(instance)).toBe(60);
  const gauntlets = instance.entities.with(GroundItem).filter((e) => instance.entities.get(e, GroundItem)?.item === R('eadric_gauntlet'));
  expect(gauntlets).toHaveLength(1);
  void bob;
  void cal;
});
