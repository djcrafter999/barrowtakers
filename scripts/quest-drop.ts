import type {} from '@flagstone-engine/chat/shared';
import type {} from '@flagstone-engine/inventory/shared';
import type {} from '@flagstone-engine/npc/shared';
import type {} from '@flagstone-engine/quests/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { defineScript, PlayerControlled, type ScriptContext } from '@flagstone-engine/sim';
import type {} from '../modules/barrows/shared.ts';

/**
 * Quest items that come out of a barrow for each taker who needs them, not through loot
 * (docs/content.md, Quest drops): every player in the barrow's copy (the party) with the
 * quest active gets one, up to what the quest needs.
 */
const DROPS: Record<string, { item: string; quest: string; max: number }> = {
  'barrowtakers:barrow_hound': { item: 'barrowtakers:hound_tooth', quest: 'barrowtakers:q_crays_iron', max: 8 },
  'barrowtakers:cist_hearth': { item: 'barrowtakers:wenna_comb', quest: 'barrowtakers:q_wennas_comb', max: 1 },
  'barrowtakers:hasket_seal': { item: 'barrowtakers:hasket_ledger', quest: 'barrowtakers:q_hasket_ledger', max: 1 },
};

function drop(ctx: ScriptContext, npc: EntityId): void {
  const d = DROPS[ctx.use('npc').npcOf(npc) ?? ''];
  if (d === undefined || !ctx.has('quests')) return;
  const quests = ctx.use('quests');
  if (quests.quest(d.quest) === undefined) return;
  const inventory = ctx.use('inventory');
  const name = inventory.item(d.item)?.name ?? d.item;
  for (const p of ctx.instance.entities.with(PlayerControlled)) {
    if (quests.state(p, d.quest) !== 'active' || inventory.count(p, d.item) >= d.max) continue;
    if (inventory.give(p, d.item, 1) > 0) continue; // a full bag keeps it from them
    ctx.use('chat').system(`You find ${name}.`, [p]);
  }
}

/** onDeath of barrow hounds and the Hearth Throne room's cist: the quest drop. */
export const questDrop = defineScript<{ npc: EntityId }>('barrowtakers:quest_drop', (ctx, { npc }) => drop(ctx, npc));

/** onDeath of the Hasket vault's seal-stone: a seal broken (Wake +4, R32), and the ledger for whoever seeks it. */
export const hasketSealBroken = defineScript<{ npc: EntityId }>('barrowtakers:hasket_seal_broken', (ctx, { npc }) => {
  const barrows = ctx.use('barrows');
  barrows.change(ctx.instance, barrows.config.wakePerSeal);
  drop(ctx, npc);
});
