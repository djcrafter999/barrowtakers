import type {} from '@flagstone-engine/chat/shared';
import { InstanceClosed, InstanceOpened } from '@flagstone-engine/instances/shared';
import { ItemRemoved, PickedUp } from '@flagstone-engine/inventory/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { defineServer } from '@flagstone-engine/server';
import { defineSystem, type MapInstance, PlayerControlled } from '@flagstone-engine/sim';
import { type BarrowProperty, BarrowPropertySchema, type BarrowsApi, barrowsModule, STAGES, StageRisen, WakeChanged } from './shared.ts';

interface WakeState {
  wake: number;
  stage: number;
  highest: number;
  /** Relics dropped in this instance by players, by item: picking them up again adds no Wake (R32). */
  dropped: Record<string, number>;
}

export const barrows = defineServer(barrowsModule, (ctx): BarrowsApi => {
  const { config, world } = ctx;
  const inventory = ctx.use('inventory');
  const chat = ctx.use('chat');

  const barrowOf = (instance: MapInstance): BarrowProperty | undefined => {
    const raw = instance.map.meta.properties?.barrow;
    if (raw === undefined) return undefined;
    const parsed = BarrowPropertySchema.safeParse(raw);
    return parsed.success ? parsed.data : undefined;
  };

  // R31: Wake belongs to the instance, from its opening to its release, in the module's store.
  const key = (instance: MapInstance) => `wake:${instance.key}`;
  const read = (instance: MapInstance): WakeState | undefined => {
    if (barrowOf(instance) === undefined) return undefined;
    const s = ctx.store.get(key(instance)) as WakeState | undefined;
    if (s !== undefined) return s;
    const fresh: WakeState = { wake: 0, stage: 0, highest: 0, dropped: {} };
    ctx.store.set(key(instance), fresh);
    return fresh;
  };
  const write = (instance: MapInstance, s: WakeState) => ctx.store.set(key(instance), s);
  // Instances do not survive a restart: forget what the store kept from before.
  for (const k of ctx.store.keys('wake:')) ctx.store.delete(k);

  const players = (instance: MapInstance) => instance.entities.with(PlayerControlled);
  const send = (instance: MapInstance, s: WakeState | undefined, to: readonly EntityId[] = players(instance)) => {
    if (to.length > 0) ctx.notify(WakeChanged, s === undefined ? { wake: 0, stage: -1 } : { wake: s.wake, stage: s.stage }, to);
  };

  const stageFor = (wake: number) => {
    let i = 0;
    STAGES.forEach((st, n) => {
      if (wake >= st.from) i = n;
    });
    return i;
  };

  const set = (instance: MapInstance, value: number) => {
    const s = read(instance);
    if (s === undefined) return;
    const wake = Math.max(0, Math.min(100, Math.round(value)));
    const before = s.stage;
    const next: WakeState = { ...s, wake, highest: Math.max(s.highest, wake), stage: Math.max(s.stage, stageFor(wake)) };
    write(instance, next);
    // R33: each stage entered is announced once, in order, to everyone inside.
    for (let st = before + 1; st <= next.stage; st++) {
      const stage = STAGES[st];
      if (stage === undefined) continue;
      chat.system(stage.line, players(instance));
      instance.events.emit(StageRisen, { stage: st, name: stage.name });
    }
    if (next.wake !== s.wake || next.stage !== s.stage) send(instance, next);
  };
  const change = (instance: MapInstance, delta: number) => {
    const s = read(instance);
    if (s !== undefined) set(instance, s.wake + delta);
  };

  ctx.on(InstanceOpened, (instance) => {
    if (barrowOf(instance) !== undefined) write(instance, { wake: 0, stage: 0, highest: 0, dropped: {} });
  });
  ctx.on(InstanceClosed, (instance) => ctx.store.delete(key(instance)));
  ctx.onInstanceReleased((instance) => ctx.store.delete(key(instance)));

  // R32: +1 every 9 s while anyone is inside.
  ctx.system(
    defineSystem({
      id: 'barrows:wake',
      run: (instance: MapInstance) => {
        if (barrowOf(instance) === undefined || players(instance).length === 0) return;
        if (instance.tick % instance.ticksFor(config.wakeEveryMs) !== 0) return;
        change(instance, 1);
      },
    }),
  );

  const isRelic = (item: string | null) => item !== null && (inventory.item(item)?.tags.includes('relic') ?? false);

  // R32: +2 per relic lifted from the barrow floor; each one counts once, however often it is dropped.
  ctx.on(ItemRemoved, (instance, { entity, item, count }) => {
    const s = read(instance);
    if (s === undefined || !isRelic(item) || !instance.entities.has(entity as EntityId, PlayerControlled)) return;
    write(instance, { ...s, dropped: { ...s.dropped, [item]: (s.dropped[item] ?? 0) + count } });
  });
  ctx.on(PickedUp, (instance, { item, count }) => {
    const s = read(instance);
    if (s === undefined || item === null || !isRelic(item)) return;
    const again = Math.min(count, s.dropped[item] ?? 0);
    if (again > 0) write(instance, { ...s, dropped: { ...s.dropped, [item]: (s.dropped[item] ?? 0) - again } });
    const fresh = count - again;
    if (fresh > 0) change(instance, config.wakePerRelic * fresh);
  });

  // The Wake bar: tell a player what they walked into (or that they left).
  ctx.onPlayerArrive((instance, id) => send(instance, read(instance), [id]));

  ctx.command({
    name: 'barrows:wake',
    role: 'admin',
    usage: '<player|instance key> <value>',
    description: "Sets the Wake of a barrow instance (a player's, or by key).",
    run: ([who = '', value = '']) => {
      const n = Number(value);
      const p = ctx.findPlayer(who);
      const instance = p !== undefined ? world.instanceOf(p.entity) : world.instances.list().find((i) => i.key === who);
      if (instance === undefined || !Number.isFinite(n) || barrowOf(instance) === undefined)
        return { ok: false, output: 'Usage: barrows:wake <player in a barrow | instance key> <0-100>' };
      set(instance, n);
      const s = read(instance);
      return { ok: true, output: `${instance.key}: Wake ${s?.wake}, ${STAGES[s?.stage ?? 0]?.name}` };
    },
  });

  return {
    config,
    barrow: barrowOf,
    wake: (i) => read(i)?.wake,
    stage: (i) => read(i)?.stage,
    highest: (i) => read(i)?.highest,
    change,
    set,
  };
});
