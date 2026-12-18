import { fileURLToPath } from 'node:url';
import type { Bot } from '@flagstone-engine/bots';
import { OpenDialogue } from '@flagstone-engine/dialogue/shared';
import type {} from '@flagstone-engine/flags/shared';
import type {} from '@flagstone-engine/npc/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { type MapInstance, Position } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import type { TestWorld } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { HESSEL } from '../map-scripts/marrowby.ts';
import { answer, talkTo } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

/** Walks up to a wandering townsperson wherever they are now and starts talking. */
async function talkToWanderer(world: TestWorld, bot: Bot, npcId: string) {
  const id = bot.self().id as EntityId;
  const instance = world.server.world.instanceOf(id) as MapInstance;
  const npc = world.server.modules.use('npc');
  const who = npc.list(instance).find((e) => npc.npcOf(e) === npcId);
  const at = who === undefined ? undefined : instance.entities.get(who, Position);
  if (who === undefined || at === undefined) throw new Error(`${npcId} is not here`);
  const spot = instance.findFreeTile({ x: at.x, y: at.y, floor: 0 });
  world.command(`teleport ${bot.self().name} ${spot?.x} ${spot?.y}`);
  await world.advance({ ticks: 1 });
  expect((await bot.intent('dialogue:talk', { entity: who })).ok).toBe(true);
  await world.advance({ ticks: 1 });
}

const said = (world: TestWorld, bot: Bot) => {
  const id = bot.self().id as EntityId;
  return world.server.world.instanceOf(id)?.entities.get(id, OpenDialogue)?.text ?? '';
};

scenario('Brother Amis greets a new taker once ("You fell off the cart"), then as a regular; Old Pell points them at the Reeve', async (t) => {
  const world = await t.startGame(game);
  const flags = world.server.modules.use('flags');
  const ann = await world.bot('ann');
  await talkToWanderer(world, ann, R('brother_amis'));
  expect(said(world, ann)).toContain('You fell off the cart.');
  expect(flags.is(ann.self().id as EntityId, 'met_amis')).toBe(true);
  await ann.intent('dialogue:close', {});
  await talkToWanderer(world, ann, R('brother_amis'));
  expect(said(world, ann)).toContain("Back again? Sit. You're paler than last time.");
  await answer(world, ann, 'What happens if I die');
  expect(said(world, ann)).toContain('dying does not mend it');
  await ann.intent('dialogue:close', {});

  await talkToWanderer(world, ann, R('old_pell'));
  await answer(world, ann, 'Where do I start?');
  expect(said(world, ann)).toContain("The Reeve's Hall");
});

scenario('Hessel speaks of the knocking only once a taker knows three names', async (t) => {
  const world = await t.startGame(game);
  const flags = world.server.modules.use('flags');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  const choices = () => world.server.world.instanceOf(id)?.entities.get(id, OpenDialogue)?.choices ?? [];
  await talkTo(world, ann, R('mother_hessel'), HESSEL);
  expect(choices()).not.toContain('You look troubled, Mother.');
  await ann.intent('dialogue:close', {});
  flags.set(id, 'name_rank', 3);
  await talkTo(world, ann, R('mother_hessel'), HESSEL);
  await answer(world, ann, 'You look troubled, Mother.');
  expect(said(world, ann)).toContain('I hear something knock');
});
