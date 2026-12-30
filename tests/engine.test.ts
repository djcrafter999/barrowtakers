import { fileURLToPath } from 'node:url';
import type { EntityId, MapId } from '@flagstone-engine/schema';
import { OpenDialogue } from '@flagstone-engine/dialogue/shared';
import type {} from '@flagstone-engine/npc/shared';
import type {} from '@flagstone-engine/stats/shared';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { REEVE } from '../map-scripts/marrowby.ts';
import type {} from '@flagstone-engine/inventory/shared';
import type {} from '../modules/callings/shared.ts';
import { enterBrinebarrow, instanceKey, talkTo } from './helpers.ts';

/** What the game relies on the engine for, from engine issues it has hit (docs/engine-notes.md). */
const game = fileURLToPath(new URL('..', import.meta.url));
const DOWNS = 'barrowtakers:downs';

scenario('an arrival pushed off its tile beside a barrow mouth does not land on the mouth (flagstone-engine#18)', async (t) => {
  const world = await t.startGame(game);
  const ann = await world.bot('ann');
  const bob = await world.bot('bob');
  world.command(`teleport ann 40 31 0 ${DOWNS}`);
  await ann.waitFor(() => ann.mapId() === DOWNS && ann.self().y === 31, { what: 'ann at (40,31)' });
  world.command(`teleport bob 40 31 0 ${DOWNS}`);
  await bob.waitFor(() => bob.mapId() === DOWNS, { what: 'bob on the Downs' });
  await world.advance({ ticks: 5 });
  expect({ x: bob.self().x, y: bob.self().y }).not.toEqual({ x: 40, y: 30 });
});

scenario('twin shades pair up in the map filled at boot too (flagstone-engine#19)', async (t) => {
  const world = await t.startGame(game);
  const instance = world.server.world.instances.get('barrowtakers:twinbarrow' as MapId, 'shared');
  if (instance === undefined) throw new Error('no Twinbarrow at boot');
  const npc = world.server.modules.use('npc');
  expect(npc.list(instance).filter((e) => npc.npcOf(e) === 'barrowtakers:twin_shade')).toHaveLength(16);
});

scenario("a barrow's sounds stay in the party's own copy of it", async (t) => {
  const world = await t.startGame(game);
  const ann = await world.bot('ann');
  const bob = await world.bot('bob');
  await enterBrinebarrow(world, ann);
  await enterBrinebarrow(world, bob);
  expect(instanceKey(world, ann)).not.toBe(instanceKey(world, bob));
  await world.advance({ ticks: 5 });
  const sounds = (bot: typeof ann, from: number) =>
    bot.events().slice(from).filter((e) => (e as { name?: string }).name === 'audio:play');
  const [a, b] = [ann.events().length, bob.events().length];
  const mine = world.server.world.instanceOf(ann.self().id as EntityId);
  if (mine === undefined) throw new Error('ann is nowhere');
  world.command(`barrows:wake ${mine.key} 100`);
  await world.advance({ ticks: 5 });
  expect(sounds(ann, a).length).toBeGreaterThan(0);
  expect(sounds(bob, b)).toHaveLength(0);
});

scenario('one bystander on the path does not stop a long walk across the Downs', async (t) => {
  const world = await t.startGame(game);
  const ann = await world.bot('ann');
  const bob = await world.bot('bob');
  world.command(`teleport ann 67 82 0 ${DOWNS}`);
  world.command(`teleport bob 67 80 0 ${DOWNS}`);
  await ann.waitFor(() => ann.mapId() === DOWNS, { what: 'ann on the Downs' });
  await bob.waitFor(() => bob.mapId() === DOWNS, { what: 'bob on the Downs' });
  await world.advance({ ticks: 3 });
  // Sturdy, so the creatures of the Downs do not settle it first.
  const stats = world.server.modules.use('stats');
  const id = ann.self().id as EntityId;
  stats.addModifier(id, { source: 'test', target: 'health', add: 1_000_000 });
  stats.restore(id);
  await ann.intent('core:moveTo', { x: 41, y: 63, floor: 0 });
  await world.advance({ seconds: 60 });
  expect({ x: ann.self().x, y: ann.self().y }).toEqual({ x: 41, y: 63 });
});

scenario('a double click on "The Spade" still asks before the calling is written (barrowtakers#215)', async (t) => {
  const world = await t.startGame(game);
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  await talkTo(world, ann, 'barrowtakers:reeve_hasket', REEVE);
  const open = () => world.server.world.instanceOf(id)?.entities.get(id, OpenDialogue);
  const turn = open()?.turn;
  expect(turn).toBeDefined();
  // Both clicks answer the page they were made on, as the dialogue window sends them.
  const clicks = await Promise.all([ann.intent('dialogue:choose', { choice: 0, turn }), ann.intent('dialogue:choose', { choice: 0, turn })]);
  await world.advance({ ticks: 1 });
  expect(clicks).toEqual([{ ok: true }, { ok: false, code: 'not_shown' }]);
  expect(open()?.choices[0]).toBe('Yes. The Spade.');
  expect(world.server.modules.use('callings').calling(id)).toBeUndefined();
});

scenario('what is broken in a barrow stays broken, and the barrow is never refilled (flagstone-engine#26)', async (t) => {
  const world = await t.startGame(game);
  const ann = await world.bot('ann');
  await enterBrinebarrow(world, ann);
  const instance = world.server.world.instanceOf(ann.self().id as EntityId);
  if (instance === undefined) throw new Error('ann is nowhere');
  const stats = world.server.modules.use('stats');
  const npc = world.server.modules.use('npc');
  const id = ann.self().id as EntityId;
  stats.addModifier(id, { source: 'test', target: 'health', add: 1_000_000 });
  stats.restore(id);
  const cists = () => npc.list(instance).filter((e) => npc.npcOf(e) === 'barrowtakers:cist_brine' && npc.state(e) !== 'dead');
  const before = cists().length;
  world.server.modules.use('combat').damage(null, cists()[0] as EntityId, 10_000);
  await world.advance({ seconds: 120 });
  expect(cists()).toHaveLength(before - 1);
});

scenario('a Spade who logs out at full health comes back at full health (barrowtakers#229)', async (t) => {
  const world = await t.startGame(game);
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  expect(world.server.modules.use('callings').choose(id, 'spade')).toBe(true);
  const before = world.server.modules.use('stats').resource(id, 'health');
  expect(before?.current).toBe(before?.max);
  ann.close();
  await world.restart(); // the calling's bonus is not saved: it comes back after the saved health
  const again = await world.bot('ann');
  expect(world.server.modules.use('stats').resource(again.self().id as EntityId, 'health')).toEqual(before);
});

scenario("the Claimant's arrival is played at its tile: the carrier's client does not have the Claimant yet, and would stay silent", async (t) => {
  const world = await t.startGame(game);
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  world.command('teleport ann 30 30');
  await world.advance({ ticks: 2 });
  world.server.modules.use('inventory').give(id, 'barrowtakers:brine_torc', 1);
  await world.advance({ seconds: 1.1 });
  world.command('stats:set ann ward 0');
  await world.advance({ seconds: 1.1 });
  const heard = ann
    .events()
    .filter((e) => e.name === 'audio:play')
    .map((e) => e.data as { id: string; at: unknown })
    .find((s) => s.id === 'barrowtakers:claimant_arrives');
  const near = { x: expect.any(Number), y: expect.any(Number), floor: 0 };
  expect(heard?.at).toEqual(near);
});
