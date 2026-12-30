import type {} from '@flagstone-engine/quests/shared';
import type {} from '@flagstone-engine/chat/shared';
import type {} from '@flagstone-engine/particles/shared';
import type {} from '@flagstone-engine/audio/shared';
import type {} from '@flagstone-engine/lighting/shared';
import { InstanceClosed, InstanceOpened } from '@flagstone-engine/instances/shared';
import { Died, Hit } from '@flagstone-engine/combat/shared';
import { Bag, ItemRemoved, PickedUp } from '@flagstone-engine/inventory/shared';
import type {} from '@flagstone-engine/parties/shared';
import type {} from '@flagstone-engine/skills/shared';
import type {} from '@flagstone-engine/flags/shared';
import type {} from '@flagstone-engine/stats/shared';
import { NpcKilled, NpcSpawned } from '@flagstone-engine/npc/shared';
import { type EntityId, firstGids, type MapId } from '@flagstone-engine/schema';
import { defineServer } from '@flagstone-engine/server';
import { defineSystem, type MapInstance, PlayerControlled, Position } from '@flagstone-engine/sim';
import { type BarrowProperty, BarrowPropertySchema, type BarrowsApi, barrowsModule, CarriedOut, Earthfall, Kneeling, LANTERN, STAGES, StageRisen, WakeChanged } from './shared.ts';

/** The Risen stage's index in STAGES. */
const RISEN = STAGES.findIndex((st) => st.name === 'Risen');

interface WakeState {
  wake: number;
  stage: number;
  highest: number;
  /** Relics dropped in this instance by players, by item: picking them up again adds no Wake (R32). */
  dropped: Record<string, number>;
  /** Tick of the last rising (R34). */
  lastRise: number;
  /** Wights that rose and may still be alive. */
  risen: number[];
  /** The guardian has spawned in this instance (once, R34). */
  guardian: boolean;
  /** R35: the king has not risen yet, walks, or is dead for good. */
  king: 'sleeping' | 'risen' | 'dead';
  /** Kings of this barrow killed so far (two in Twinbarrow: R35 holds on the second). */
  kingsFallen: number;
  /** R46: the king kneeling at the Lid, and the tick he rises again unless laid. */
  kneeling?: { npc: number; until: number } | undefined;
  /** Tick when earthfall clears, while it seals the way out. */
  sealedUntil: number;
  /** Tick the instance opened (the run's length, R39). */
  openedAt: number;
  /** Takers who were inside during the run, and what each carried out by the mouth. */
  members: string[];
  carried: Record<string, string[]>;
}

const fresh = (): WakeState => ({ wake: 0, stage: 0, highest: 0, dropped: {}, lastRise: -1, risen: [], guardian: false, king: 'sleeping', kingsFallen: 0, sealedUntil: -1, openedAt: -1, members: [], carried: {} });

export const barrows = defineServer(barrowsModule, (ctx): BarrowsApi => {
  const { config, world } = ctx;
  const inventory = ctx.use('inventory');
  const chat = ctx.use('chat');
  const npc = ctx.use('npc');
  const skills = ctx.use('skills');
  const flags = ctx.use('flags');
  const particles = ctx.has('particles') ? ctx.use('particles') : undefined;
  const audio = ctx.has('audio') ? ctx.use('audio') : undefined;
  /** M6: a sound to the takers inside this instance, at a spot (positional) or everywhere in it. */
  const sound = (instance: MapInstance, id: string, at: { x: number; y: number; floor: number } | null = null) => {
    const to = players(instance);
    // `to` keeps the sound in this party's copy: without it the engine plays to every copy of the map.
    if (to.length > 0) audio?.play(`barrowtakers:${id}`, at === null ? null : { ...at, map: instance.mapId }, to);
  };

  /**
   * The barrow property as parsed, by the property itself: several systems ask for it every tick on every
   * open map (#219). All copies of a map share it, and a live edit of the map brings a new one.
   */
  const parsedBarrows = new WeakMap<object, { barrow: BarrowProperty | undefined }>();
  const barrowOf = (instance: MapInstance): BarrowProperty | undefined => {
    const raw = instance.map.meta.properties?.barrow;
    if (typeof raw !== 'object' || raw === null) return undefined;
    let known = parsedBarrows.get(raw);
    if (known === undefined) {
      known = { barrow: BarrowPropertySchema.safeParse(raw).data };
      parsedBarrows.set(raw, known);
    }
    return known.barrow;
  };

  // R31: Wake belongs to the instance, from its opening to its release, in the module's store.
  const key = (instance: MapInstance) => `wake:${instance.key}`;
  const read = (instance: MapInstance): WakeState | undefined => {
    if (barrowOf(instance) === undefined) return undefined;
    const s = ctx.store.get(key(instance)) as WakeState | undefined;
    if (s !== undefined) return s;
    const made = { ...fresh(), openedAt: instance.tick };
    ctx.store.set(key(instance), made);
    return made;
  };
  const write = (instance: MapInstance, s: WakeState) => ctx.store.set(key(instance), s);
  // Instances do not survive a restart: forget what the store kept from before.
  for (const k of ctx.store.keys('wake:')) ctx.store.delete(k);

  /**
   * The takers inside who are online. A character lingering after a disconnect is not "inside" for the
   * Wake, the rising or party scaling (R31: a barrow does not stir while its taker is logged out).
   */
  const players = (instance: MapInstance) => {
    const here = instance.entities.with(PlayerControlled);
    if (here.length === 0) return here;
    const online = new Set(ctx.players().filter((p) => p.online).map((p) => p.entity));
    return here.filter((id) => online.has(id));
  };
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
      if (st > 0) sound(instance, `stinger_${stage.name.toLowerCase()}`); // R33: once per stage
      onStage(instance, st);
    }
    if (next.wake !== s.wake || next.stage !== s.stage) send(instance, next);
  };
  // ---- R34: the dead rise; the guardian walks at Risen ----

  const RISEN = 3;
  const graves = (instance: MapInstance) => ctx.placed('grave').filter((g) => g.mapId === instance.mapId);
  const alive = (instance: MapInstance, ids: readonly number[]) =>
    ids.filter((id) => instance.entities.exists(id as EntityId) && npc.state(id as EntityId) !== 'dead');

  /** One rising: a wight from each of the N graves nearest to any player, up to the stage's cap. */
  const rise = (instance: MapInstance) => {
    const s = read(instance);
    const barrow = barrowOf(instance);
    if (s === undefined || barrow === undefined) return;
    const rule = config.rising[s.stage];
    if (rule === undefined || s.stage === 0) return;
    const living = alive(instance, s.risen);
    const room = Math.max(0, rule.cap - living.length);
    const people = players(instance)
      .map((p) => instance.entities.get(p, Position))
      .filter((p) => p !== undefined);
    const nearest = graves(instance)
      .map((g) => {
        const f = g.entity.floor ?? 0;
        const d = Math.min(
          ...people.map((p) => (p.floor === f ? Math.max(Math.abs(p.x - g.entity.x), Math.abs(p.y - g.entity.y)) : 1000 + Math.abs(p.floor - f))),
        );
        return { x: g.entity.x, y: g.entity.y, floor: f, d, id: g.entity.id };
      })
      .sort((a, b) => a.d - b.d || a.id.localeCompare(b.id))
      .slice(0, Math.min(rule.graves, room));
    const risen = [...living];
    for (const g of nearest) {
      const id = npc.spawn(instance, barrow.wight, g);
      if (id === null) continue;
      risen.push(id);
      particles?.burst('barrowtakers:fx_grave_rise', { x: g.x, y: g.y, floor: g.floor, map: instance.mapId, instance: instance.instanceKey });
      sound(instance, 'wight_rise', g);
    }
    write(instance, { ...(read(instance) as WakeState), risen, lastRise: instance.tick });
  };

  const onStage = (instance: MapInstance, stage: number) => {
    const barrow = barrowOf(instance);
    const s = read(instance);
    if (barrow === undefined || s === undefined) return;
    particles?.burst('barrowtakers:fx_wake_stage', { ...barrow.throneSpot, map: instance.mapId, instance: instance.instanceKey });
    if (stage >= RISEN && !s.guardian) {
      write(instance, { ...s, guardian: true });
      npc.spawn(instance, barrow.guardian, barrow.guardianSpot);
    }
    if (stage === STAGES.length - 1) wrath(instance);
    rise(instance); // the first wights of a stage rise as it begins
  };

  // ---- R35: Wrath. The king rises; earthfall seals the way out for 90 s ----

  const earthfallGid = (instance: MapInstance, barrow: BarrowProperty): number => {
    const cut = barrow.earthfallTile.lastIndexOf('/');
    const tileset = barrow.earthfallTile.slice(0, cut);
    const index = Number(barrow.earthfallTile.slice(cut + 1));
    const sets = instance.map.meta.tilesets;
    const at = sets.findIndex((id) => id === tileset);
    if (at < 0) throw new Error(`${instance.mapId}: earthfallTile names ${tileset}, which the map does not use`);
    return (firstGids(world.project, sets)[at] ?? 1) + index;
  };
  const layerOf = (instance: MapInstance) => instance.map.meta.layers[0]?.id ?? 'ground';

  const wrath = (instance: MapInstance) => {
    const barrow = barrowOf(instance);
    const s = read(instance);
    if (barrow === undefined || s === undefined || s.king !== 'sleeping') return;
    const king = npc.spawn(instance, barrow.king, barrow.throneSpot);
    if (barrow.twin !== undefined) npc.spawn(instance, barrow.twin.king, barrow.twin.throneSpot);
    const gid = earthfallGid(instance, barrow);
    const layer = layerOf(instance);
    for (const t of barrow.earthfall) instance.setTile(t.x, t.y, t.floor, layer, gid);
    instance.evictFromBlocked(barrow.earthfall);
    const mid = barrow.earthfall[Math.floor(barrow.earthfall.length / 2)] ?? barrow.earthfall[0];
    if (mid !== undefined) instance.events.emit(Earthfall, { sealed: true, ...mid });
    if (mid !== undefined) sound(instance, 'earthfall', mid);
    sound(instance, 'king_rising', barrow.throneSpot);
    write(instance, { ...(read(instance) as WakeState), king: king === null ? 'sleeping' : 'risen', sealedUntil: instance.tick + instance.ticksFor(config.earthfallMs) });
  };

  ctx.system(
    defineSystem({
      id: 'barrows:earthfall',
      run: (instance: MapInstance) => {
        const s = read(instance);
        if (s === undefined || s.sealedUntil < 0 || instance.tick < s.sealedUntil) return;
        const barrow = barrowOf(instance);
        if (barrow === undefined) return;
        const layer = layerOf(instance);
        for (const t of barrow.earthfall) instance.clearTile(t.x, t.y, t.floor, layer);
        const mid = barrow.earthfall[Math.floor(barrow.earthfall.length / 2)] ?? barrow.earthfall[0];
        if (mid !== undefined) instance.events.emit(Earthfall, { sealed: false, ...mid });
        if (mid !== undefined) sound(instance, 'earthfall', mid);
        write(instance, { ...s, sealedUntil: -1 });
      },
    }),
  );

  // Grave-goods cists break with a crack of wood and stone.
  ctx.on(NpcKilled, (instance, { npc: which, entity }) => {
    if (!which.startsWith('barrowtakers:cist_')) return;
    const at = instance.entities.get(entity as EntityId, Position);
    if (at !== undefined) sound(instance, 'cist_break', { x: at.x, y: at.y, floor: at.floor ?? 0 });
  });

  // Knocking under the Lid: three slow knocks every 20 s until the king is laid (Long Barrow, -2).
  ctx.system(
    defineSystem({
      id: 'barrows:lid_knock',
      run: (instance: MapInstance) => {
        const barrow = barrowOf(instance);
        if (barrow?.lid === undefined || instance.tick % instance.ticksFor(20_000) !== 0) return;
        if (read(instance)?.king === 'dead') return;
        sound(instance, 'lid_knock', barrow.lid);
      },
    }),
  );

  // The king's death: Wake falls to 60, and he does not rise again in this instance.
  // Where two kings rise together (Twinbarrow), that happens on the second death.
  ctx.on(NpcKilled, (instance, { npc: which }) => {
    const barrow = barrowOf(instance);
    const s = read(instance);
    if (barrow === undefined || s === undefined || s.king === 'dead') return;
    const kings = [barrow.king, ...(barrow.twin === undefined ? [] : [barrow.twin.king])];
    if (!kings.includes(which)) return;
    if (barrow.lid !== undefined) {
      // R46: he cannot be killed outright. Whatever put him down, he gets up again at his throne.
      write(instance, { ...s, kneeling: undefined });
      instance.scheduler.after(1000, () => {
        const id = npc.spawn(instance, barrow.king, barrow.throneSpot);
        if (id !== null) rouse(id, config.laying.riseAt);
      });
      return;
    }
    const kingsFallen = (s.kingsFallen ?? 0) + 1;
    if (kingsFallen < kings.length) {
      write(instance, { ...s, kingsFallen });
      return;
    }
    write(instance, { ...s, kingsFallen, king: 'dead' });
    set(instance, config.wakeAfterKing);
  });

  // ---- R46: the Laying. The king of a barrow with a lid kneels at it, and is laid or rises ----

  const stats = ctx.use('stats');
  const skills2 = ctx.use('skills');
  const combat = ctx.use('combat');
  /** Saelred kneeling, by entity: nobody may attack him, and he attacks nobody. */
  const kneelingNow = new Set<number>();
  combat.addRule((attacker, target) => (kneelingNow.has(attacker) || kneelingNow.has(target) ? false : undefined));

  const rouse = (id: EntityId, fraction: number) => {
    const max = stats.resource(id, 'health')?.max;
    if (max !== undefined) stats.set(id, 'health', Math.max(1, Math.round(max * fraction)));
  };

  const kneel = (instance: MapInstance, id: EntityId) => {
    const barrow = barrowOf(instance);
    const s = read(instance);
    if (barrow?.lid === undefined || s === undefined || s.kneeling !== undefined) return;
    const until = instance.tick + instance.ticksFor(config.laying.kneelMs);
    write(instance, { ...s, kneeling: { npc: id, until } });
    kneelingNow.add(id);
    // He goes down at the Lid's side, stops fighting, and everyone stops fighting him.
    const spot = instance.findFreeTile({ x: barrow.lid.x, y: barrow.lid.y - 1, floor: barrow.lid.floor });
    const at = instance.entities.get(id, Position);
    if (spot !== null && at !== undefined) instance.entities.set(id, Position, { ...at, x: spot.x, y: spot.y, floor: barrow.lid.floor });
    skills2.applyStatus(id, config.laying.status);
    combat.setTarget(id, null);
    combat.clearThreat(id);
    for (const p of instance.entities.with(PlayerControlled)) if (combat.target(p) === id) combat.setTarget(p, null);
    chat.system(`${npc.npc(npc.npcOf(id) ?? '')?.name ?? 'The king'} falls to his knees at the Lid. If anyone knows his names, now is the time to speak them.`, players(instance));
    instance.events.emit(Kneeling, { npc: id, kneeling: true, laid: false });
  };

  const riseAgain = (instance: MapInstance) => {
    const s = read(instance);
    if (s?.kneeling === undefined) return;
    const id = s.kneeling.npc as EntityId;
    write(instance, { ...s, kneeling: undefined });
    kneelingNow.delete(id);
    if (!instance.entities.exists(id)) return;
    skills2.removeStatus(id, config.laying.status);
    rouse(id, config.laying.riseAt);
    chat.system(`${npc.npc(npc.npcOf(id) ?? '')?.name ?? 'The king'} rises again. Nobody spoke his names.`, players(instance));
    instance.events.emit(Kneeling, { npc: id, kneeling: false, laid: false });
  };

  const knowsNames = (player: EntityId) => config.laying.names.every((f) => flags.is(player, f));

  const lay = (instance: MapInstance, player: EntityId): 'laid' | 'not_kneeling' | 'no_names' => {
    const s = read(instance);
    if (s?.kneeling === undefined || !instance.entities.exists(s.kneeling.npc as EntityId)) return 'not_kneeling';
    if (!knowsNames(player)) return 'no_names';
    const id = s.kneeling.npc as EntityId;
    const at = instance.entities.get(id, Position);
    const name = npc.npc(npc.npcOf(id) ?? '')?.name ?? 'The king';
    kneelingNow.delete(id);
    write(instance, { ...s, kneeling: undefined, king: 'dead' });
    npc.despawn(id);
    if (at !== undefined) for (const table of config.laying.loot) inventory.dropLoot(instance, at, table);
    const inside = players(instance);
    for (const p of inside) {
      flags.set(p, config.laying.flag, 1);
      if (ctx.has('quests')) ctx.use('quests').progress(p, 'custom', 'laid_saelred');
    }
    chat.system(`The last name is spoken. ${name} lies down under the Lid, and is still.`, inside);
    sound(instance, 'music_laying');
    instance.events.emit(Kneeling, { npc: id, kneeling: false, laid: true });
    set(instance, config.wakeAfterKing);
    return 'laid';
  };

  // He kneels the moment a blow takes him below a quarter (and on his own think, for damage from anywhere else).
  const checkKneel = (instance: MapInstance, id: EntityId) => {
    const barrow = barrowOf(instance);
    if (barrow?.lid === undefined || npc.npcOf(id) !== barrow.king || kneelingNow.has(id)) return;
    const h = stats.resource(id, 'health');
    if (h !== undefined && h.current > 0 && h.current < h.max * config.laying.kneelBelow) kneel(instance, id);
  };
  ctx.on(Hit, (instance, { target }) => checkKneel(instance, target as EntityId));
  ctx.system(
    defineSystem({
      id: 'barrows:laying',
      run: (instance: MapInstance) => {
        const barrow = barrowOf(instance);
        if (barrow?.lid === undefined) return;
        const s = read(instance);
        if (s === undefined) return;
        if (s.kneeling !== undefined && instance.tick >= s.kneeling.until) riseAgain(instance);
        else if (s.king === 'risen' && s.kneeling === undefined && instance.tick % 5 === 0)
          for (const e of npc.list(instance)) if (npc.npcOf(e) === barrow.king) checkKneel(instance, e);
      },
    }),
  );

  ctx.system(
    defineSystem({
      id: 'barrows:rising',
      run: (instance: MapInstance) => {
        const s = read(instance);
        if (s === undefined || s.stage === 0 || players(instance).length === 0) return;
        const rule = config.rising[s.stage];
        if (rule !== undefined && instance.tick - s.lastRise >= instance.ticksFor(rule.everyMs)) rise(instance);
      },
    }),
  );

  const change = (instance: MapInstance, delta: number) => {
    const s = read(instance);
    if (s !== undefined) set(instance, s.wake + delta);
  };

  ctx.on(InstanceOpened, (instance) => {
    if (barrowOf(instance) !== undefined) write(instance, { ...fresh(), openedAt: instance.tick });
  });
  ctx.on(InstanceClosed, (instance) => ctx.store.delete(key(instance)));
  ctx.onInstanceReleased((instance) => ctx.store.delete(key(instance)));

  // R32: +1 every 24 s while anyone is inside.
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

  // R12: Whispering carriers inside add 1 per stack every 30 s. The curses module keeps the
  // stacks (a Wax Plug leaves none), so the barrow reads them off each player's status.
  ctx.system(
    defineSystem({
      id: 'barrows:whispering',
      run: (instance: MapInstance) => {
        if (barrowOf(instance) === undefined) return;
        if (instance.tick % instance.ticksFor(config.whisperEveryMs) !== 0) return;
        let stacks = 0;
        for (const id of players(instance)) stacks += skills.statuses(id).find((s) => s.id === 'barrowtakers:curse_whispering')?.stacks ?? 0;
        if (stacks > 0) change(instance, stacks);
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

  // ---- R38: a taker who dies in a barrow drops every relic on the death tile ----
  ctx.on(Died, (instance, { entity, x, y, floor }) => {
    const id = entity as EntityId;
    if (barrowOf(instance) === undefined || !instance.entities.has(id, PlayerControlled)) return;
    const party = ctx.use('parties').members(id);
    const owners = ctx
      .players()
      .filter((p) => party.includes(p.entity))
      .map((p) => p.name);
    const relics = new Map<string, number>();
    for (const slot of instance.entities.get(id, Bag)?.slots ?? [])
      if (slot !== null && isRelic(slot.item)) relics.set(slot.item, (relics.get(slot.item) ?? 0) + slot.count);
    for (const [item, count] of relics) {
      if (!inventory.take(id, item, count)) continue;
      for (let i = 0; i < count; i++) inventory.spawnGround(instance, { x, y, floor }, item, 1, owners);
    }
    if (relics.size > 0) chat.system(config.relicsDropped, [id]);
  });

  // ---- R37: party scaling ----
  // Every barrow creature spawned in a barrow instance (spawner, rising, guardian or king) gets +25% maximum
  // health per player inside beyond the first, counted as it spawns.
  ctx.on(NpcSpawned, (instance, { entity, npc: npcId }) => {
    if (barrowOf(instance) === undefined || config.unscaled.includes(npcId)) return;
    if (npc.npc(npcId)?.faction !== 'barrow') return;
    const extra = players(instance).length - 1;
    if (extra <= 0) return;
    const stats = ctx.use('stats');
    const id = entity as EntityId;
    stats.addModifier(id, { source: 'barrows:party', target: 'health', mul: config.healthPerExtraPlayer * extra });
    const max = stats.resource(id, 'health')?.max;
    if (max !== undefined) stats.set(id, 'health', max);
  });

  // ---- R39: the run summary, and the carried_out event ----

  /** Where each taker (by name) last was: a barrow instance, or nowhere. */
  const inBarrow = new Map<string, { instance: MapInstance; died: boolean }>();
  const nameOf = (id: EntityId) => ctx.players().find((p) => p.entity === id)?.name;
  const mapName = (instance: MapInstance) => {
    const short = instance.mapId.split(':')[1] ?? instance.mapId;
    return short.charAt(0).toUpperCase() + short.slice(1).replace(/_/g, ' ');
  };
  const clock = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

  const summary = (instance: MapInstance, s: WakeState): string[] => {
    const value = (items: readonly string[]) => items.reduce((sum, i) => sum + (inventory.item(i)?.value ?? 0), 0);
    const ms = (instance.tick - s.openedAt) * (1000 / world.tickRate);
    const lines = [`Run summary, ${mapName(instance)}: ${clock(ms)} long, highest Wake ${s.highest}.`];
    let total = 0;
    for (const name of s.members) {
      const items = s.carried[name] ?? [];
      total += value(items);
      const names = items.map((i) => inventory.item(i)?.name ?? i);
      lines.push(`  ${name}: ${names.length === 0 ? 'nothing' : `${names.join(', ')} (${value(items)} groats)`}`);
    }
    lines.push(`  Carried out: ${total} groats in relics.`);
    return lines;
  };

  /** The run ends when its last taker is out: everyone who took part gets the summary, if anything came out. */
  const maybeEndRun = (instance: MapInstance) => {
    const s = read(instance);
    if (s === undefined || players(instance).length > 0) return;
    if (Object.values(s.carried).some((c) => c.length > 0)) {
      const lines = summary(instance, s);
      const to = s.members.map((n) => ctx.findPlayer(n)?.entity).filter((e): e is EntityId => e !== undefined);
      for (const line of lines) chat.system(line, to);
    }
    write(instance, { ...s, members: [], carried: {} });
  };

  ctx.on(Died, (instance, { entity }) => {
    const name = nameOf(entity as EntityId);
    const was = name === undefined ? undefined : inBarrow.get(name);
    if (was !== undefined && was.instance === instance) was.died = true;
  });

  ctx.onPlayerArrive((instance, id) => {
    send(instance, read(instance), [id]); // the Wake bar: what they walked into, or that they left
    if (ctx.has('lighting')) ctx.use('lighting').setLight(id, barrowOf(instance) === undefined ? null : { ...LANTERN });
    const name = nameOf(id);
    if (name === undefined) return;
    const was = inBarrow.get(name);
    if (was !== undefined && was.instance !== instance) {
      inBarrow.delete(name);
      const s = read(was.instance);
      if (s !== undefined && !was.died) {
        // Out by the mouth (a death sends them to the Lychgate instead).
        const items: string[] = [];
        for (const slot of instance.entities.get(id, Bag)?.slots ?? [])
          if (slot !== null && isRelic(slot.item)) for (let i = 0; i < slot.count; i++) items.push(slot.item);
        if (items.length > 0) {
          write(was.instance, { ...s, carried: { ...s.carried, [name]: [...(s.carried[name] ?? []), ...items] } });
          instance.events.emit(CarriedOut, { barrow: was.instance.mapId, player: id, relics: items.length, items, stage: s.stage });
          if (ctx.has('quests')) {
            const quests = ctx.use('quests');
            // Quests count it as `carry_out_<barrow>` (q_first_lift: carry_out_brinebarrow).
            quests.progress(id, 'custom', `carry_out_${was.instance.mapId.split(':')[1] ?? was.instance.mapId}`, items.length);
            // Risen and Back (q_hush_bounty): relics out of a run whose barrow reached Risen.
            if (s.stage >= RISEN) quests.progress(id, 'custom', 'carry_out_risen');
          }
        }
      }
      maybeEndRun(was.instance);
    }
    const s = read(instance);
    if (s !== undefined) {
      inBarrow.set(name, { instance, died: false });
      if (!s.members.includes(name)) write(instance, { ...s, members: [...s.members, name] });
    }
  });
  ctx.onPlayerLeave((instance, id) => {
    const name = nameOf(id);
    if (name !== undefined) inBarrow.delete(name);
    if (read(instance) !== undefined) instance.scheduler.after(50, () => maybeEndRun(instance));
  });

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

  ctx.command({
    name: 'barrows:kneel',
    role: 'admin',
    usage: '<player>',
    description: 'Beats the king of the player\'s barrow (one with a Lid) down to just under the kneel line, so he kneels (R46).',
    run: ([who = '']) => {
      const p = ctx.findPlayer(who);
      const instance = p === undefined ? undefined : world.instanceOf(p.entity);
      const barrow = instance === undefined ? undefined : barrowOf(instance);
      const king = instance === undefined || barrow?.lid === undefined ? undefined : npc.list(instance).find((e) => npc.npcOf(e) === barrow.king);
      if (instance === undefined || king === undefined) return { ok: false, output: 'Usage: barrows:kneel <player in a barrow whose king walks and has a Lid>' };
      rouse(king, config.laying.kneelBelow - 0.01);
      checkKneel(instance, king);
      return { ok: true, output: `${instance.key}: the king kneels.` };
    },
  });

  ctx.command({
    name: 'barrows:lay',
    role: 'admin',
    usage: '<player>',
    description: 'The player speaks the names at the Lid, as its dialogue does (R46): for captures, which cannot click an answer.',
    run: ([who = '']) => {
      const p = ctx.findPlayer(who);
      const instance = p === undefined ? undefined : world.instanceOf(p.entity);
      if (p === undefined || instance === undefined) return { ok: false, output: 'Usage: barrows:lay <player>' };
      const r = lay(instance, p.entity);
      return { ok: r === 'laid', output: r };
    },
  });

  // ---- R40: the charter check at the mouths on the Downs ----
  const enterMouth = (instance: MapInstance, entity: EntityId, trigger: string): 'entered' | 'refused' | 'closed' => {
    const ns = instance.mapId.split(':')[0] ?? 'barrowtakers';
    const map = `${ns}:${trigger.replace(/_mouth$/, '')}` as MapId;
    const template = world.instances.get(map);
    const barrow = template === undefined ? undefined : barrowOf(template);
    if (barrow === undefined) {
      // A barrow not built yet still has a tier, on the map the mouth is on (property `mouths`): the charter speaks first.
      const tiers = instance.map.meta.properties?.mouths as Record<string, number> | undefined;
      const tier = tiers?.[trigger.replace(/_mouth$/, '')] ?? 0;
      if (flags.get(entity, 'charter_tier') < tier) {
        chat.system(config.charterRefused, [entity]);
        return 'refused';
      }
      chat.system(config.notOpen, [entity]);
      return 'closed';
    }
    // Each taker is checked alone: a party can split at the mouth.
    if (flags.get(entity, 'charter_tier') < barrow.tier) {
      chat.system(config.charterRefused, [entity]);
      return 'refused';
    }
    instance.requestTransfer(entity, { map, ...barrow.entry });
    return 'entered';
  };

  return {
    enterMouth,
    config,
    kneeling: (i) => {
      const k = read(i)?.kneeling;
      return k === undefined ? undefined : { npc: k.npc as EntityId, until: k.until };
    },
    knowsNames,
    lay,
    barrow: barrowOf,
    wake: (i) => read(i)?.wake,
    stage: (i) => read(i)?.stage,
    highest: (i) => read(i)?.highest,
    king: (i) => read(i)?.king,
    sealed: (i) => (read(i)?.sealedUntil ?? -1) >= 0,
    risen: (i) => alive(i, read(i)?.risen ?? []) as EntityId[],
    change,
    set,
  };
});
