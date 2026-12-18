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
import { ENTRY, MOUTH_TILE, THRONE_SPOT } from '../map-scripts/reedbarrow.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

scenario('a chartered taker crosses the causeway into Reedbarrow, arrives at its entry, and walks out by its mouth', async (t) => {
  const world = await t.startGame(game);
  const ann = await world.bot('ann');
  world.server.modules.use('flags').set(ann.self().id as EntityId, 'charter_tier', 1);
  const mouth = MOUTHS.reedbarrow;
  world.command(`teleport ann ${mouth.x} ${mouth.y - 2} 0 barrowtakers:downs`);
  await ann.waitFor(() => ann.mapId() === R('downs'), { what: 'the Downs' });
  await world.advance({ ticks: 2 });
  await ann.intent('core:moveTo', { x: mouth.x, y: mouth.y, floor: 0 });
  await ann.waitFor(() => ann.mapId() === R('reedbarrow'), { what: 'Reedbarrow', timeoutTicks: 60 });
  expect({ x: ann.self().x, y: ann.self().y }).toEqual({ x: ENTRY.x, y: ENTRY.y });
  await ann.intent('core:moveTo', { x: MOUTH_TILE.x, y: MOUTH_TILE.y, floor: 0 });
  await ann.waitFor(() => ann.mapId() === R('downs'), { what: 'out by the mouth', timeoutTicks: 60 });
  expect({ x: ann.self().x, y: ann.self().y }).toEqual({ x: mouth.x, y: mouth.y - 2 });
});

scenario('at Wrath Aelfrun rises in the Bower, pulls in the farthest taker and drowns a radius-2 circle, and drops the Drowned Veil (R35)', async (t) => {
  const world = await t.startGame(game, { seed: 5 });
  const stats = world.server.modules.use('stats');
  const skills = world.server.modules.use('skills');
  const npc = world.server.modules.use('npc');
  const barrows = world.server.modules.use('barrows');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  world.server.modules.use('flags').set(id, 'charter_tier', 1);
  const mouth = MOUTHS.reedbarrow;
  world.command(`teleport ann ${mouth.x} ${mouth.y - 1} 0 barrowtakers:downs`);
  await ann.waitFor(() => ann.mapId() === R('downs'), { what: 'the Downs' });
  await world.advance({ ticks: 2 });
  await ann.intent('core:moveTo', { x: mouth.x, y: mouth.y, floor: 0 });
  await ann.waitFor(() => ann.mapId() === R('reedbarrow'), { what: 'Reedbarrow', timeoutTicks: 60 });
  stats.addModifier(id, { source: 'test', target: 'health', add: 1_000_000 });
  stats.addModifier(id, { source: 'test', target: 'defense', add: 1_000 });
  stats.restore(id);
  const instance = world.server.world.instanceOf(id) as MapInstance;
  for (const e of npc.list(instance)) if (npc.npc(npc.npcOf(e) ?? '')?.faction === 'barrow') npc.despawn(e);

  const landed: { skill: string; tiles: readonly { x: number; y: number }[]; targets: readonly number[] }[] = [];
  instance.events.on(SkillLanded, (e) => landed.push(e));
  world.command(`teleport ann ${THRONE_SPOT.x} ${THRONE_SPOT.y + 5} -1`);
  await world.advance({ ticks: 2 });
  barrows.set(instance, 100);
  const queen = npc.list(instance).find((e) => npc.npcOf(e) === R('aelfrun_risen'));
  if (queen === undefined) throw new Error('Aelfrun did not rise');
  expect(instance.entities.get(queen, Position)).toMatchObject(THRONE_SPOT);

  await ann.waitFor(() => landed.some((l) => l.skill === R('reed_drown')), { what: 'the drowning', timeoutTicks: 100 });
  const drown = landed.find((l) => l.skill === R('reed_drown'));
  expect(drown?.targets).toContain(id);
  const xs = drown?.tiles.map((p) => p.x) ?? [];
  const ys = drown?.tiles.map((p) => p.y) ?? [];
  expect(Math.max(...xs) - Math.min(...xs)).toBe(4); // a circle of radius 2
  expect(Math.max(...ys) - Math.min(...ys)).toBe(4);
  const q = instance.entities.get(queen, Position) as { x: number; y: number };
  const a = instance.entities.get(id, Position) as { x: number; y: number };
  expect(Math.max(Math.abs(q.x - a.x), Math.abs(q.y - a.y))).toBe(1); // pulled to her side
  expect(skills.statuses(id).some((s) => s.id === R('drowned'))).toBe(true);

  stats.set(queen, 'health', 0);
  await world.advance({ ticks: 2 });
  expect(barrows.king(instance)).toBe('dead');
  expect(barrows.wake(instance)).toBe(60);
  const veils = instance.entities.with(GroundItem).filter((e) => instance.entities.get(e, GroundItem)?.item === R('aelfrun_veil'));
  expect(veils).toHaveLength(1);
});
