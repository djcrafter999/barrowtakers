import type {} from '@flagstone-engine/parties/shared';
import type {} from '@flagstone-engine/inventory/shared';
import type {} from '@flagstone-engine/skills/shared';
import type { EntityId } from '@flagstone-engine/schema';
import type { Bot } from '@flagstone-engine/bots';
import type { ScenarioContext, TestWorld } from '@flagstone-engine/testkit';
import type { MapInstance } from '@flagstone-engine/sim';
import type {} from '@flagstone-engine/stats/shared';
import type {} from '../modules/barrows/shared.ts';

/** Puts `others` in `leader`'s party (invite and accept). */
export async function party(world: TestWorld, leader: Bot, ...others: Bot[]): Promise<void> {
  for (const other of others) {
    const r = await leader.intent('parties:invite', { name: other.self().name });
    if (!r.ok) throw new Error(`invite failed: ${JSON.stringify(r)}`);
    await world.advance({ ticks: 1 });
    const answer = await other.intent('parties:answer', { entity: leader.self().id, accept: true });
    if (!answer.ok) throw new Error(`answer failed: ${JSON.stringify(answer)}`);
  }
  await world.advance({ ticks: 1 });
}

/** Teleports a bot to the tile in front of the Brinebarrow mouth and walks it in. */
export async function enterBrinebarrow(world: TestWorld, bot: Bot): Promise<void> {
  const here = bot.self();
  if (bot.mapId() !== 'barrowtakers:downs' || here.x !== 40 || here.y !== 31)
    world.command(`teleport ${bot.self().name} 40 31 0 barrowtakers:downs`);
  await bot.waitFor(() => bot.mapId() === 'barrowtakers:downs', { what: 'the Downs' });
  await world.advance({ ticks: 2 }); // let the teleport land before walking
  await bot.intent('core:moveTo', { x: 40, y: 30, floor: 0 });
  await bot.waitFor(() => bot.mapId() === 'barrowtakers:brinebarrow', { what: 'Brinebarrow', timeoutTicks: 200 });
}

/** The key of the instance a bot is in. */
export function instanceKey(world: TestWorld, bot: Bot): string | undefined {
  return world.server.world.instanceOf(bot.self().id as EntityId)?.key;
}

/** Puts an item on the ground under a bot and has it pick it up (a real pickup: `pickedUp` and all). */
export async function pickUp(world: TestWorld, bot: Bot, item: string): Promise<void> {
  const id = bot.self().id as EntityId;
  const instance = world.server.world.instanceOf(id);
  if (instance === undefined) throw new Error('bot is nowhere');
  const self = bot.self();
  const [ground] = world.server.modules.use('inventory').spawnGround(instance, { x: self.x, y: self.y, floor: self.floor ?? 0 }, item, 1);
  if (ground === undefined) throw new Error(`could not drop ${item}`);
  const r = await bot.intent('inventory:pickUp', { entity: ground });
  if (!r.ok) throw new Error(`pick up failed: ${JSON.stringify(r)}`);
}

/** A bot's stacks of a status (0 if it has none). */
export function stacks(world: TestWorld, bot: Bot, status: string): number {
  return (
    world.server.modules
      .use('skills')
      .statuses(bot.self().id as EntityId)
      .find((s) => s.id === status)?.stacks ?? 0
  );
}

/** A taker the dead cannot kill, standing in Brinebarrow, so the rising can be counted. */
export async function unkillable(t: ScenarioContext, game: string, seed = 5) {
  const world = await t.startGame(game, { seed });
  const stats = world.server.modules.use('stats');
  const ann = await world.bot('ann');
  await enterBrinebarrow(world, ann);
  const id = ann.self().id as EntityId;
  stats.addModifier(id, { source: 'test', target: 'health', add: 1_000_000 });
  stats.addModifier(id, { source: 'test', target: 'defense', add: 1_000 });
  stats.restore(id);
  const instance = world.server.world.instanceOf(id) as MapInstance;
  return { world, ann, instance, barrows: world.server.modules.use('barrows') };
}

