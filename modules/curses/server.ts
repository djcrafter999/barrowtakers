import { CombatState, Died, Respawned } from '@flagstone-engine/combat/shared';
import { Bag, EquipmentChanged, ItemAdded, ItemRemoved } from '@flagstone-engine/inventory/shared';
import type {} from '@flagstone-engine/npc/shared';
import { type EntityId, tileProperties } from '@flagstone-engine/schema';
import { defineServer } from '@flagstone-engine/server';
import { defineSystem, type MapInstance, Movement, PlayerControlled, Position } from '@flagstone-engine/sim';
import type {} from '@flagstone-engine/skills/shared';
import type {} from '@flagstone-engine/stats/shared';
import { curseStatus, FAMILIES, type Family, relicInfo } from './relics.ts';
import { type CursesApi, cursesModule, WardChanged } from './shared.ts';

const none = (): Record<Family, number> => Object.fromEntries(FAMILIES.map((f) => [f, 0])) as Record<Family, number>;

export const curses = defineServer(cursesModule, (ctx): CursesApi => {
  const { config, world } = ctx;
  const stats = ctx.use('stats');
  const inventory = ctx.use('inventory');
  const skills = ctx.use('skills');
  const npc = ctx.use('npc');
  const combat = ctx.use('combat');
  const chat = ctx.use('chat');

  const isPlayer = (id: EntityId) => world.instanceOf(id)?.entities.has(id, PlayerControlled) === true;

  // ---- R6: curse evaluation ----

  const carried = (id: EntityId): Record<Family, number> => {
    const out = none();
    const bag = world.instanceOf(id)?.entities.get(id, Bag);
    for (const slot of bag?.slots ?? []) {
      if (slot === null) continue;
      const info = relicInfo(inventory.item(slot.item)?.tags);
      if (info?.cursed === true && info.family !== undefined) out[info.family] += slot.count;
    }
    return out;
  };

  const statusOf = (id: EntityId, status: string) => skills.statuses(id).find((s) => s.id === status);
  /** W (R16): summed weight of cursed relics in the bag. Warded families count half (charms, M2). */
  const weight = (id: EntityId): number => {
    let w = 0;
    const bag = world.instanceOf(id)?.entities.get(id, Bag);
    for (const slot of bag?.slots ?? []) {
      if (slot === null) continue;
      const info = relicInfo(inventory.item(slot.item)?.tags);
      if (info?.cursed === true) w += info.weight * slot.count;
    }
    return w;
  };

  const stacksOf = (id: EntityId, status: string) => statusOf(id, status)?.stacks ?? 0;

  /** Sets a status to exactly `stacks` stacks (0 removes it), with a fresh duration. */
  const setStacks = (id: EntityId, status: string, stacks: number) => {
    skills.removeStatus(id, status);
    for (let i = 0; i < stacks; i++) skills.applyStatus(id, status, null);
  };

  /** R7: Leaden makes each step take 20% longer per stack. Movement is re-made on every map change. */
  const applyWalk = (id: EntityId, leaden: number) => {
    const instance = world.instanceOf(id);
    const mov = instance?.entities.get(id, Movement);
    if (instance === undefined || mov === undefined) return;
    const speedMs = Math.round(world.config.player.speedMs * (1 + config.leadenPerStack * leaden));
    if (mov.speedMs !== speedMs) instance.entities.set(id, Movement, { ...mov, speedMs });
  };

  /**
   * Sets each family's stacks to what the bag holds. With `refresh`, a curse
   * that would run out within `refreshMs` x 6 gets a fresh duration (curse
   * statuses last 10 minutes; re-applying more often would restart
   * Gnawing's 4 s beat).
   */
  const evaluate = (id: EntityId, refresh = false) => {
    if (!isPlayer(id)) return;
    const counts = carried(id);
    for (const family of FAMILIES) {
      const want = Math.min(config.maxStacks, counts[family]);
      const status = curseStatus(family);
      const now = statusOf(id, status);
      const stale = refresh && want > 0 && (now?.leftMs ?? 0) < config.refreshMs * 6;
      if (stale || (now?.stacks ?? 0) !== want) setStacks(id, status, want);
    }
    applyWalk(id, Math.min(config.maxStacks, counts.leaden));
  };

  ctx.on(ItemAdded, (_i, { entity }) => evaluate(entity as EntityId));
  ctx.on(ItemRemoved, (_i, { entity }) => evaluate(entity as EntityId));
  ctx.on(EquipmentChanged, (_i, { entity }) => evaluate(entity as EntityId));
  ctx.onPlayerEnter((_i, entity) => evaluate(entity));
  ctx.onPlayerArrive((_i, entity) => evaluate(entity));
  ctx.on(Respawned, (_i, { entity }) => evaluate(entity as EntityId));

  // Refresh carried curses so they never run out while carried.
  ctx.system(
    defineSystem({
      id: 'curses:refresh',
      run: (instance: MapInstance) => {
        if (instance.tick % instance.ticksFor(config.refreshMs) !== 0) return;
        for (const id of instance.entities.with(PlayerControlled)) evaluate(id, true);
      },
    }),
  );

  // ---- R9: Gnawing bites 1 per stack every 4 s ----
  // Done here rather than as the status's periodic damage, which goes through the skill damage
  // formula (defense, at least 1) and so would not be exactly 1 per stack.
  ctx.system(
    defineSystem({
      id: 'curses:gnawing',
      run: (instance: MapInstance) => {
        if (instance.tick % instance.ticksFor(config.gnawingEveryMs) !== 0) return;
        for (const id of instance.entities.with(PlayerControlled)) {
          const stacks = stacksOf(id, curseStatus('gnawing'));
          if (stacks > 0 && !combat.isDead(id)) combat.damage(null, id, stacks);
        }
      },
    }),
  );

  // ---- R11: Wightsworn draws barrow creatures ----

  ctx.system(
    defineSystem({
      id: 'curses:wightsworn',
      run: (instance: MapInstance) => {
        if (instance.tick % instance.ticksFor(config.wightswornEveryMs) !== 0) return;
        const carriers: { id: EntityId; x: number; y: number; floor: number; stacks: number }[] = [];
        for (const id of instance.entities.with(PlayerControlled)) {
          const stacks = stacksOf(id, curseStatus('wightsworn'));
          const pos = instance.entities.get(id, Position);
          const dead = instance.entities.get(id, CombatState)?.dead === true;
          if (stacks > 0 && pos !== undefined && !dead) carriers.push({ id, ...pos, stacks });
        }
        if (carriers.length === 0) return;
        const r = config.wightswornRadius;
        for (const creature of npc.list(instance)) {
          const def = npc.npc(npc.npcOf(creature) ?? '');
          if (def?.faction !== 'barrow' || npc.state(creature) === 'dead') continue;
          const pos = instance.entities.get(creature, Position);
          if (pos === undefined) continue;
          let best: { id: EntityId; stacks: number; d: number } | undefined;
          for (const c of carriers) {
            const d = Math.max(Math.abs(c.x - pos.x), Math.abs(c.y - pos.y));
            if (c.floor !== pos.floor || d > r || !instance.canSee(pos, c)) continue;
            if (best === undefined || c.stacks > best.stacks || (c.stacks === best.stacks && d < best.d))
              best = { id: c.id, stacks: c.stacks, d };
          }
          if (best !== undefined && combat.canAttack(creature, best.id)) combat.setTarget(creature, best.id);
        }
      },
    }),
  );

  // ---- R16-R18: Ward drains with weight, regenerates without, warns at 30 ----

  /** Fractions of a Ward point not yet applied, by character (drain negative, regen positive). */
  const wardAcc = new Map<EntityId, number>();
  /** Characters warned since Ward last stood above the line (R18). */
  const warned = new Set<EntityId>();
  const lastSent = new Map<EntityId, string>();

  const onSaltwell = (instance: MapInstance, id: EntityId): boolean => {
    const pos = instance.entities.get(id, Position);
    if (pos === undefined) return false;
    for (const layer of instance.map.meta.layers) {
      const gid = instance.tileAt(pos.x, pos.y, pos.floor, layer.id);
      if (gid !== 0 && tileProperties(world.project, instance.map, gid).tags.includes('saltwell')) return true;
    }
    return false;
  };

  const sendWard = (id: EntityId, force = false) => {
    const ward = stats.resource(id, 'ward');
    if (ward === undefined) return;
    const data = { current: ward.current, max: ward.max, thin: ward.current <= config.wardThin, weight: weight(id) };
    const key = JSON.stringify(data);
    if (!force && lastSent.get(id) === key) return;
    lastSent.set(id, key);
    ctx.notify(WardChanged, data, [id]);
  };

  /** R18: the warning, once per crossing to 30 or below. */
  const checkThin = (id: EntityId) => {
    const ward = stats.resource(id, 'ward')?.current;
    if (ward === undefined) return;
    if (ward > config.wardThin) warned.delete(id);
    else if (!warned.has(id)) {
      warned.add(id);
      chat.system('Your Ward is thin. Something has noticed.', [id]);
    }
  };

  const wardSecond = (instance: MapInstance, id: EntityId) => {
    const w = weight(id);
    let acc = wardAcc.get(id) ?? 0;
    if (w > 0) {
      if (acc > 0) acc = 0;
      acc -= w * config.wardDrainPerWeight;
    } else {
      if (acc < 0) acc = 0;
      acc += onSaltwell(instance, id) ? 1 : 1000 / config.wardRegenEveryMs;
    }
    // Whole points only; a tiny epsilon keeps 20 x 0.05 from landing at 0.9999.
    const whole = acc < 0 ? Math.ceil(acc - 1e-9) : Math.floor(acc + 1e-9);
    if (whole !== 0) {
      stats.change(id, 'ward', whole);
      acc -= whole;
    }
    const ward = stats.resource(id, 'ward');
    if (ward !== undefined && ward.current >= ward.max && acc > 0) acc = 0;
    wardAcc.set(id, acc);
  };

  ctx.system(
    defineSystem({
      id: 'curses:ward',
      run: (instance: MapInstance) => {
        if (instance.tick % instance.ticksFor(1000) !== 0) return;
        // R16: only characters in the world drain; one lingering after a disconnect does not.
        const online = new Set(ctx.players().filter((p) => p.online).map((p) => p.entity));
        for (const id of instance.entities.with(PlayerControlled)) {
          if (!online.has(id) || combat.isDead(id)) continue;
          wardSecond(instance, id);
          checkThin(id);
          sendWard(id);
        }
      },
    }),
  );
  ctx.onPlayerArrive((_i, id) => {
    checkThin(id);
    sendWard(id, true);
  });
  ctx.onPlayerLeave((_i, id) => {
    wardAcc.delete(id);
    lastSent.delete(id);
    warned.delete(id);
  });

  // ---- R4: death does not change Ward ----
  // Combat's respawn refills every resource, so keep Ward at death and put it back on respawn.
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

  return { config, carried, weight, evaluate: (id) => evaluate(id) };
});
