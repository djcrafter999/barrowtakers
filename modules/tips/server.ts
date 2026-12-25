import { ItemAdded } from '@flagstone-engine/inventory/shared';
import type {} from '@flagstone-engine/quests/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { defineServer } from '@flagstone-engine/server';
import { PlayerControlled } from '@flagstone-engine/sim';
import type {} from '../barrows/shared.ts';
import type {} from '../callings/shared.ts';
import { relicInfo } from '../curses/relics.ts';
import { TIPS, type TipId, TipShown, type TipsApi, tipsModule } from './shared.ts';

export const tips = defineServer(tipsModule, (ctx): TipsApi => {
  const { config } = ctx;
  const inventory = ctx.use('inventory');
  const quests = ctx.use('quests');
  const callings = ctx.use('callings');
  const barrows = ctx.use('barrows');

  /** Tips each character has had since it entered the world. Nothing is saved: First Lift ends them for good. */
  const shown = new Map<EntityId, Set<TipId>>();
  const had = (id: EntityId) => {
    const set = shown.get(id) ?? new Set<TipId>();
    shown.set(id, set);
    return set;
  };
  const novice = (id: EntityId) => quests.state(id, config.until) !== 'done' && (shown.get(id)?.size ?? 0) < TIPS.length;

  const show = (id: EntityId, tip: TipId, item?: string) => {
    if (!novice(id) || had(id).has(tip)) return;
    had(id).add(tip);
    ctx.notify(TipShown, { tip, ...(item === undefined ? {} : { item }) }, [id]);
  };

  ctx.onPlayerArrive((instance, id) => {
    if (barrows.barrow(instance) !== undefined) show(id, 'wake');
    else if (callings.calling(id) === undefined) show(id, 'start');
  });
  ctx.on(ItemAdded, (instance, { entity, item }) => {
    const id = entity as EntityId;
    if (!instance.entities.has(id, PlayerControlled) || relicInfo(inventory.item(item)?.tags)?.cursed !== true) return;
    show(id, 'curse', item);
    show(id, 'ward');
  });
  ctx.onPlayerLeave((_i, id) => shown.delete(id));

  ctx.command({
    name: 'tips:off',
    role: 'admin',
    usage: '<player>',
    description: 'No first-run tips for a character until it next enters the world (for captures).',
    run: ([who = '']) => {
      const p = ctx.findPlayer(who);
      if (p === undefined) return { ok: false, output: `No playing character named '${who}'.` };
      shown.set(p.entity, new Set(TIPS));
      return { ok: true, output: `No tips for ${who}.` };
    },
  });

  return { config, novice };
});
