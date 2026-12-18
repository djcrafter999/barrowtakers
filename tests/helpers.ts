import type {} from '@flagstone-engine/parties/shared';
import type { EntityId } from '@flagstone-engine/schema';
import type { Bot } from '@flagstone-engine/bots';
import type { TestWorld } from '@flagstone-engine/testkit';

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
  world.command(`teleport ${bot.self().name} 40 31 0 barrowtakers:downs`);
  await bot.waitFor(() => bot.mapId() === 'barrowtakers:downs', { what: 'the Downs' });
  await bot.intent('core:moveTo', { x: 40, y: 30, floor: 0 });
  await bot.waitFor(() => bot.mapId() === 'barrowtakers:brinebarrow', { what: 'Brinebarrow', timeoutTicks: 200 });
}

/** The key of the instance a bot is in. */
export function instanceKey(world: TestWorld, bot: Bot): string | undefined {
  return world.server.world.instanceOf(bot.self().id as EntityId)?.key;
}
