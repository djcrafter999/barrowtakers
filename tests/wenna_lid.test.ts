import { fileURLToPath } from 'node:url';
import { OpenDialogue } from '@flagstone-engine/dialogue/shared';
import type {} from '@flagstone-engine/flags/shared';
import type {} from '@flagstone-engine/npc/shared';
import type {} from '@flagstone-engine/quests/shared';
import type { EntityId } from '@flagstone-engine/schema';
import type { MapInstance } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { LID_DOOR, WENNA_SPOT } from '../map-scripts/long_barrow.ts';
import { HESSEL } from '../map-scripts/marrowby.ts';
import { answer, finishQuest, party, talkTo } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

scenario("Wenna waits at the Lid; her Lid branches open only to a taker on (or past) The Long Barrow, which talking to her there completes", async (t) => {
  const world = await t.startGame(game);
  const npc = world.server.modules.use('npc');
  const quests = world.server.modules.use('quests');
  const [ann, bob] = await world.bots('ann', 'bob');
  if (ann === undefined || bob === undefined) throw new Error('no bots');
  const a = ann.self().id as EntityId;
  const b = bob.self().id as EntityId;
  const flags = world.server.modules.use('flags');
  for (const id of [a, b]) flags.set(id, 'charter_tier', 3);
  await party(world, ann, bob);
  // Ann has Hessel's errand; Bob is only along.
  finishQuest(world, a, R('q_who_whispers'));
  await talkTo(world, ann, R('mother_hessel'), HESSEL);
  await answer(world, ann, 'Where is the knocking coming from?');
  expect(quests.state(a, R('q_long_barrow'))).toBe('active');
  await ann.intent('dialogue:close', {});

  for (const bot of [ann, bob]) {
    world.command(`teleport ${bot.self().name} ${LID_DOOR.x} ${LID_DOOR.y - 2} -2 barrowtakers:long_barrow`);
    await bot.waitFor(() => bot.mapId() === R('long_barrow'), { what: 'the Long Barrow' });
  }
  await world.advance({ ticks: 2 });
  const instance = world.server.world.instanceOf(a) as MapInstance;
  expect(world.server.world.instanceOf(b)).toBe(instance);
  for (const e of npc.list(instance)) if (npc.npc(npc.npcOf(e) ?? '')?.faction === 'barrow') npc.despawn(e);
  const wenna = npc.list(instance).find((e) => npc.npcOf(e) === R('wenna'));
  if (wenna === undefined) throw new Error('Wenna is not at the Lid');
  expect(ann.see(wenna)).toMatchObject({ x: WENNA_SPOT.x, y: WENNA_SPOT.y, floor: -2 });

  // Stage 1: the Lid chamber's door.
  expect(await ann.moveTo(LID_DOOR.x, LID_DOOR.y, -2)).toEqual({ ok: true });
  await world.advance({ ticks: 2 });
  expect(quests.state(a, R('q_long_barrow'))).toBe('active');

  const talk = async (bot: typeof ann, id: EntityId) => {
    expect(await bot.moveTo(WENNA_SPOT.x + 1, WENNA_SPOT.y, -2)).toEqual({ ok: true });
    expect((await bot.intent('dialogue:talk', { entity: wenna })).ok).toBe(true);
    await world.advance({ ticks: 1 });
    return instance.entities.get(id, OpenDialogue);
  };
  // Bob has no part in it: she does not look at him, and offers nothing.
  const his = await talk(bob, b);
  expect(his?.text).toContain('she is not waiting for you');
  expect(his?.choices ?? []).not.toContain('How do I lay him?');
  expect(his?.choices ?? []).toHaveLength(1); // only the way out
  await bob.intent('dialogue:close', {});
  await bob.moveTo(WENNA_SPOT.x + 3, WENNA_SPOT.y, -2);

  // Ann: the meeting completes the quest, then the Lid branches.
  const hers = await talk(ann, a);
  expect(hers?.text).toContain('So the well sent you');
  await world.advance({ ticks: 1 });
  expect(quests.state(a, R('q_long_barrow'))).toBe('done');
  await ann.intent('dialogue:choose', { choice: 0 });
  await world.advance({ ticks: 1 });
  const lid = instance.entities.get(a, OpenDialogue);
  expect(lid?.text).toContain('Saelred is under that lid');
  expect(lid?.choices).toEqual(expect.arrayContaining(['How do I lay him?', 'Where are his names?']));
});
