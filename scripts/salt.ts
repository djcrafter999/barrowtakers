import type {} from '@flagstone-engine/chat/shared';
import type {} from '@flagstone-engine/inventory/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { defineScript } from '@flagstone-engine/sim';
import type {} from '@flagstone-engine/skills/shared';
import type {} from '@flagstone-engine/stats/shared';
import type {} from '../modules/curses/shared.ts';

export const SALT = { ward: 25, status: 'barrowtakers:salted' };
export const SALT_REFUSED = 'The salt has no more to give you yet.';

/**
 * Grave-salt's onUse (R23): Ward +25 and `salted` for 10 minutes. While
 * salted, or while a Claimant holds the Ward at 0, it is refused and kept
 * (the item has `consume: false`; the script takes it on success).
 */
export const useGraveSalt = defineScript<{ user: EntityId; item: string }>('barrowtakers:use_grave_salt', (ctx, { user, item }) => {
  const chat = ctx.use('chat');
  const skills = ctx.use('skills');
  if (skills.statuses(user).some((s) => s.id === SALT.status)) {
    chat.system(SALT_REFUSED, [user]);
    return;
  }
  if (ctx.use('curses').claimed(user)) {
    chat.system('The Claimant has hold of you. The salt cannot reach your Ward.', [user]);
    return;
  }
  if (!ctx.use('inventory').take(user, item, 1)) return;
  ctx.use('stats').change(user, 'ward', SALT.ward);
  skills.applyStatus(user, SALT.status, user);
  chat.system('The salt bites, and your Ward steadies.', [user]);
});
