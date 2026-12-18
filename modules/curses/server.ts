import { Died, Respawned } from '@flagstone-engine/combat/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { defineServer } from '@flagstone-engine/server';
import { PlayerControlled } from '@flagstone-engine/sim';
import type {} from '@flagstone-engine/stats/shared';
import { type CursesApi, cursesModule } from './shared.ts';

export const curses = defineServer(cursesModule, (ctx): CursesApi => {
  const stats = ctx.use('stats');

  // R4: death does not change Ward. Combat's respawn refills every resource,
  // so remember Ward at death and put it back when the character respawns.
  const wardAtDeath = new Map<EntityId, number>();
  ctx.on(Died, (instance, { entity }) => {
    const id = entity as EntityId;
    if (!instance.entities.has(id, PlayerControlled)) return;
    const ward = stats.resource(id, 'ward');
    if (ward !== undefined) wardAtDeath.set(id, ward.current);
  });
  ctx.on(Respawned, (_instance, { entity }) => {
    const id = entity as EntityId;
    const ward = wardAtDeath.get(id);
    if (ward === undefined) return;
    wardAtDeath.delete(id);
    stats.set(id, 'ward', ward);
  });
  ctx.onPlayerLeave((_instance, entity) => wardAtDeath.delete(entity));

  return { config: ctx.config };
});
