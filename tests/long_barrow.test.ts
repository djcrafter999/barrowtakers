import { fileURLToPath } from 'node:url';
import type {} from '@flagstone-engine/flags/shared';
import { GroundItem } from '@flagstone-engine/inventory/shared';
import type {} from '@flagstone-engine/npc/shared';
import { SkillLanded } from '@flagstone-engine/skills/shared';
import type {} from '@flagstone-engine/stats/shared';
import { type MapInstance, Position } from '@flagstone-engine/sim';
import type {} from '../modules/barrows/shared.ts';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { MOUTHS } from '../map-scripts/downs.ts';
import { COFFIN_TILES, ENTRY, GUARDIAN_SPOT, LID_DOOR, MOUTH_TILE, STAIRS_0, STAIRS_1 } from '../map-scripts/long_barrow.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

scenario("a tier-3 taker walks up to the Long Barrow's door, arrives at its entry, and walks out by its mouth; a tier-2 one is refused", async (t) => {
  const world = await t.startGame(game);
  const [ann, bob] = await world.bots('ann', 'bob');
  if (ann === undefined || bob === undefined) throw new Error('no bots');
  const flags = world.server.modules.use('flags');
  flags.set(ann.self().id as EntityId, 'charter_tier', 3);
  flags.set(bob.self().id as EntityId, 'charter_tier', 2);
  const mouth = MOUTHS.long_barrow; // the road meets it from the north
  for (const b of [ann, bob]) {
    world.command(`teleport ${b.self().name} ${mouth.x} ${mouth.y - 2} 0 barrowtakers:downs`);
    await b.waitFor(() => b.mapId() === R('downs'), { what: 'the Downs' });
  }
  await world.advance({ ticks: 2 });

  await bob.intent('core:moveTo', { x: mouth.x, y: mouth.y, floor: 0 });
  await bob.waitFor(() => bob.heard().some((l) => l.text.includes('Your charter does not run that far')), { what: 'the refusal', timeoutTicks: 60 });
  expect(bob.mapId()).toBe(R('downs'));
  await bob.intent('core:moveTo', { x: mouth.x + 3, y: mouth.y - 3, floor: 0 });
  await world.advance({ ticks: 20 });

  await ann.intent('core:moveTo', { x: mouth.x, y: mouth.y, floor: 0 });
  await ann.waitFor(() => ann.mapId() === R('long_barrow'), { what: 'the Long Barrow', timeoutTicks: 60 });
  expect({ x: ann.self().x, y: ann.self().y }).toEqual({ x: ENTRY.x, y: ENTRY.y });
  await ann.intent('core:moveTo', { x: MOUTH_TILE.x, y: MOUTH_TILE.y, floor: 0 });
  await ann.waitFor(() => ann.mapId() === R('downs'), { what: 'out by the mouth', timeoutTicks: 60 });
  expect({ x: ann.self().x, y: ann.self().y }).toEqual({ x: mouth.x, y: mouth.y - 2 });
});

scenario('the way to the Lid runs the whole mound three times: entry to the south stairs, the court road north, down to the Lid chamber', async (t) => {
  const world = await t.startGame(game);
  const ann = await world.bot('ann');
  world.server.modules.use('flags').set(ann.self().id as EntityId, 'charter_tier', 3);
  world.command(`teleport ann ${ENTRY.x} ${ENTRY.y} 0 barrowtakers:long_barrow`);
  await ann.waitFor(() => ann.mapId() === R('long_barrow'), { what: 'the Long Barrow' });
  await world.advance({ ticks: 2 });
  // An empty barrow: this is about the way, not the dead on it.
  const npc = world.server.modules.use('npc');
  const instance = world.server.world.instanceOf(ann.self().id as EntityId) as MapInstance;
  for (const e of npc.list(instance)) if (npc.npc(npc.npcOf(e) ?? '')?.faction === 'barrow') npc.despawn(e);
  const walk = async (x: number, y: number, floor: number, then: number) => {
    await ann.intent('core:moveTo', { x, y, floor });
    await ann.waitFor(() => ann.self().floor === then, { what: `floor ${then}`, timeoutTicks: 2000 });
    await world.advance({ ticks: 2 });
  };
  await walk(STAIRS_0.x, STAIRS_0.y, 0, -1);
  await walk(STAIRS_1.x, STAIRS_1.y, -1, -2);
  await ann.intent('core:moveTo', { x: LID_DOOR.x, y: LID_DOOR.y + 4, floor: -2 });
  await ann.waitFor(() => ann.self().y === LID_DOOR.y + 4, { what: 'the Lid chamber', timeoutTicks: 400 });
  // The coffin itself cannot be walked onto.
  const rows = world.ascii(-2, R('long_barrow')).split('\n');
  for (let y = COFFIN_TILES.y; y < COFFIN_TILES.y + COFFIN_TILES.h; y++)
    for (let x = COFFIN_TILES.x; x < COFFIN_TILES.x + COFFIN_TILES.w; x++) expect(rows[y]?.[x]).toBe('#');
});

scenario("at Risen the Steward's Shade walks in the court; his Knock deafens takers around him, and he drops the Burial Chain", async (t) => {
  const world = await t.startGame(game, { seed: 2 });
  const npc = world.server.modules.use('npc');
  const stats = world.server.modules.use('stats');
  const skills = world.server.modules.use('skills');
  const barrows = world.server.modules.use('barrows');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  world.server.modules.use('flags').set(id, 'charter_tier', 3);
  world.command(`teleport ann ${GUARDIAN_SPOT.x} ${GUARDIAN_SPOT.y + 1} -1 barrowtakers:long_barrow`);
  await ann.waitFor(() => ann.mapId() === R('long_barrow'), { what: 'the Long Barrow' });
  stats.addModifier(id, { source: 'test', target: 'health', add: 1_000_000 });
  stats.addModifier(id, { source: 'test', target: 'defense', add: 1_000 });
  stats.restore(id);
  await world.advance({ ticks: 2 });
  const instance = world.server.world.instanceOf(id) as MapInstance;
  for (const e of npc.list(instance)) if (npc.npc(npc.npcOf(e) ?? '')?.faction === 'barrow') npc.despawn(e);
  const landed: { skill: string; targets: readonly number[] }[] = [];
  instance.events.on(SkillLanded, (e) => landed.push(e));

  barrows.set(instance, 74);
  expect(npc.list(instance).some((e) => npc.npcOf(e) === R('steward_shade'))).toBe(false);
  barrows.set(instance, 75);
  const steward = npc.list(instance).find((e) => npc.npcOf(e) === R('steward_shade'));
  if (steward === undefined) throw new Error('the Steward did not walk');
  const at = instance.entities.get(steward, Position);
  expect(Math.max(Math.abs((at?.x ?? 0) - GUARDIAN_SPOT.x), Math.abs((at?.y ?? 0) - GUARDIAN_SPOT.y))).toBeLessThanOrEqual(1);
  await ann.waitFor(() => landed.some((l) => l.skill === R('saelred_knock') && l.targets.includes(id)), { what: 'the Knock', timeoutTicks: 400 });
  expect(skills.statuses(id).some((s) => s.id === R('deafened'))).toBe(true);

  stats.set(steward, 'health', 0);
  await world.advance({ ticks: 2 });
  const chains = instance.entities.with(GroundItem).filter((e) => instance.entities.get(e, GroundItem)?.item === R('burial_chain'));
  expect(chains).toHaveLength(1);
});
