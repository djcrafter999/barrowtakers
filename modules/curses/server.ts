import type {} from '@flagstone-engine/quests/shared';
import { ItemSold } from '@flagstone-engine/shops/shared';
import { TradeCompleted } from '@flagstone-engine/trade/shared';
import { CombatState, Died, Respawned } from '@flagstone-engine/combat/shared';
import { Bag, EquipmentChanged, GroundItem, ItemAdded, ItemRemoved } from '@flagstone-engine/inventory/shared';
import type {} from '@flagstone-engine/npc/shared';
import { type EntityId, tileProperties } from '@flagstone-engine/schema';
import { defineServer } from '@flagstone-engine/server';
import { defineSystem, type MapInstance, Movement, OK, PlayerControlled, Position, Rng, reject } from '@flagstone-engine/sim';
import type {} from '@flagstone-engine/dialogue/shared';
import type {} from '@flagstone-engine/flags/shared';
import type {} from '@flagstone-engine/skills/shared';
import type {} from '@flagstone-engine/stats/shared';
import { Emitters } from '@flagstone-engine/particles/shared';
import type {} from '@flagstone-engine/audio/shared';
import { curseStatus, FAMILIES, type Family, relicInfo } from './relics.ts';
import { CleanseIntent, CleansingOffer, type CursesApi, cursesModule, RiteChanged, WardChanged } from './shared.ts';

const CONTRACT = 'barrowtakers:q_cleansing_contract';
/** A relic's tier from its cleanse rank (R28): 0 tier 1, 8 tier 2, 18 and up tier 3. */
const tierOf = (rank: number) => (rank >= 18 ? 3 : rank >= 8 ? 2 : 1);

const none = (): Record<Family, number> => Object.fromEntries(FAMILIES.map((f) => [f, 0])) as Record<Family, number>;

/** The market's help page, short enough for the chat window to show whole. */
export const MARKET_HELP = [
  'Selling to other takers:',
  '/curses:hawk 1 30 offers the relic in bag slot 1 for 30 groats, to everyone. Slots count from 1, along each row. Once a minute.',
  '/curses:commissions shows which two curses Quennell pays half again for today, once cleansed.',
  'To trade, stand beside a taker and press T.',
].join('\n');

export const curses = defineServer(cursesModule, (ctx): CursesApi => {
  const { config, world } = ctx;
  const stats = ctx.use('stats');
  const inventory = ctx.use('inventory');
  const skills = ctx.use('skills');
  const npc = ctx.use('npc');
  const combat = ctx.use('combat');
  const chat = ctx.use('chat');
  const particles = ctx.has('particles') ? ctx.use('particles') : undefined;
  const audio = ctx.has('audio') ? ctx.use('audio') : undefined;
  /** M6: a sound for one taker (`at` their entity: heard where they stand) or, with `to` 'all', everyone. */
  const sound = (id: string, who: EntityId | 'all', at: EntityId | null = null) => {
    if (who === 'all') audio?.play(`barrowtakers:${id}`, null);
    else audio?.play(`barrowtakers:${id}`, at, [who]);
  };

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

  /** The first cursed relic of a family in the bag (for R44's line). */
  const relicOf = (id: EntityId, family: Family): string | undefined => {
    const bag = world.instanceOf(id)?.entities.get(id, Bag);
    for (const slot of bag?.slots ?? []) {
      if (slot === null) continue;
      const info = relicInfo(inventory.item(slot.item)?.tags);
      if (info?.cursed === true && info.family === family) return slot.item;
    }
    return undefined;
  };

  const familyName = (family: Family) => family.charAt(0).toUpperCase() + family.slice(1);

  const statusOf = (id: EntityId, status: string) => skills.statuses(id).find((s) => s.id === status);

  /** R14: the families warded by what the character wears (a charm's `ward_<family>` tag). */
  const warded = (id: EntityId): Set<Family> => {
    const out = new Set<Family>();
    for (const item of Object.values(inventory.equipped(id))) {
      for (const tag of inventory.item(item)?.tags ?? []) {
        const family = FAMILIES.find((f) => tag === `ward_${f}`);
        if (family !== undefined) out.add(family);
      }
    }
    return out;
  };

  /** W (R16): summed weight of cursed relics in the bag. Warded families count half (R14). */
  const weight = (id: EntityId): number => {
    let w = 0;
    const ward = warded(id);
    const bag = world.instanceOf(id)?.entities.get(id, Bag);
    for (const slot of bag?.slots ?? []) {
      if (slot === null) continue;
      const info = relicInfo(inventory.item(slot.item)?.tags);
      if (info?.cursed === true) w += info.weight * slot.count * (info.family !== undefined && ward.has(info.family) ? 0.5 : 1);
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
    // ENGINE-GAP: https://github.com/djcrafter999/flagstone-engine/issues/24. Remove when the engine can change a player's walking speed through a documented API.
    const speedMs = Math.round(world.config.player.speedMs * (1 + config.leadenPerStack * leaden));
    if (mov.speedMs !== speedMs) instance.entities.set(id, Movement, { ...mov, speedMs });
  };

  /**
   * Sets each family's stacks to what the bag holds. With `refresh`, a curse
   * that would run out within `refreshMs` x 6 gets a fresh duration (curse
   * statuses last 10 minutes; re-applying more often would restart
   * Gnawing's 4 s beat).
   */
  const evaluate = (id: EntityId, refresh = false, announce = false) => {
    if (!isPlayer(id)) return;
    // A death strips the statuses, then the relics fall one by one (R38): that is no curse settling.
    if (world.instanceOf(id)?.entities.get(id, CombatState)?.dead === true) announce = false;
    const counts = carried(id);
    const ward = warded(id);
    for (const family of FAMILIES) {
      const want = ward.has(family) ? 0 : Math.min(config.maxStacks, counts[family]);
      const status = curseStatus(family);
      const now = statusOf(id, status);
      const had = (now?.stacks ?? 0) > 0;
      const stale = refresh && want > 0 && (now?.leftMs ?? 0) < config.refreshMs * 6;
      if (stale || (now?.stacks ?? 0) !== want) setStacks(id, status, want);
      // R44: only a change to the bag or what is worn speaks, not a map change or a respawn.
      if (announce && !had && want > 0) {
        const relic = relicOf(id, family);
        const name = relic === undefined ? 'relic' : nameOfItem(relic);
        chat.system(`The ${name}'s curse settles on you: ${familyName(family)}.`, [id]);
        sound('curse_settles', id);
      } else if (announce && had && want === 0) {
        chat.system(`${familyName(family)} lifts.`, [id]);
        sound('curse_lifts', id);
      }
    }
    applyWalk(id, ward.has('leaden') ? 0 : Math.min(config.maxStacks, counts.leaden));
    aura(id);
  };

  /** M6: motes in each carried family's colour around the carrier, more from 2 stacks (art-and-audio.md, Particles). */
  const aura = (id: EntityId) => {
    if (particles === undefined) return;
    const want = new Set<string>();
    for (const family of FAMILIES) {
      const stacks = statusOf(id, curseStatus(family))?.stacks ?? 0;
      if (stacks > 0) want.add(`barrowtakers:fx_curse_${family}`);
      if (stacks > 1) want.add(`barrowtakers:fx_curse_${family}_more`);
    }
    const has = (world.instanceOf(id)?.entities.get(id, Emitters)?.ids ?? []).filter((x) => x.startsWith('barrowtakers:fx_curse_'));
    for (const x of has) if (!want.has(x)) particles.detach(id, x);
    for (const x of want) if (!has.includes(x)) particles.attach(id, x);
  };

  ctx.on(ItemAdded, (_i, { entity, item }) => {
    // A cursed relic coming into the bag: a soft chime and a low note in its family's tone.
    const info = relicInfo(inventory.item(item)?.tags);
    if (info?.cursed === true && isPlayer(entity as EntityId))
      sound(`relic_pickup_${info.family}`, entity as EntityId);
    evaluate(entity as EntityId, false, true);
  });
  ctx.on(ItemRemoved, (_i, { entity }) => evaluate(entity as EntityId, false, true));
  ctx.on(EquipmentChanged, (_i, { entity }) => evaluate(entity as EntityId, false, true));
  ctx.onPlayerEnter((_i, entity) => evaluate(entity));
  ctx.onPlayerArrive((_i, entity) => evaluate(entity));
  ctx.on(Respawned, (_i, { entity }) => evaluate(entity as EntityId));
  // R42: a trade's swap already speaks through itemAdded/itemRemoved; this makes both sides' statuses,
  // walking time and Ward weight match their new bags in the trade's own tick even if that changes.
  ctx.on(TradeCompleted, (_i, { a, b }) => {
    evaluate(a as EntityId);
    evaluate(b as EntityId);
  });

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

  // ---- R13: Grasping relics crawl back ----
  // ENGINE-GAP: https://github.com/djcrafter999/flagstone-engine/issues/27. Remove when the engine can refuse the drop of one item.
  // The engine cannot refuse one item's drop (engine-notes.md, Engine gaps), so a dropped grasping relic
  // is taken off the ground and given back in the same tick. Trade, cleansing and the Claim take it with
  // inventory.take and leave nothing on the ground, and R38's death drop is owned, so neither crawls back.
  const grasped: { instance: MapInstance; entity: EntityId; item: string; count: number }[] = [];
  ctx.on(ItemRemoved, (instance, { entity, item, count }) => {
    const id = entity as EntityId;
    if (relicInfo(inventory.item(item)?.tags)?.grasping !== true || !isPlayer(id) || combat.isDead(id)) return;
    grasped.push({ instance, entity: id, item, count });
  });
  ctx.system(
    defineSystem({
      id: 'curses:grasping',
      run: (instance: MapInstance) => {
        if (grasped.length === 0) return;
        for (const g of grasped.filter((x) => x.instance === instance)) {
          grasped.splice(grasped.indexOf(g), 1);
          const at = instance.entities.get(g.entity, Position);
          if (at === undefined) continue;
          let back = 0;
          for (const e of instance.entities.with(GroundItem)) {
            const ground = instance.entities.get(e, GroundItem);
            const p = instance.entities.get(e, Position);
            if (ground?.item !== g.item || ground.owners.length > 0 || p === undefined) continue;
            if (p.x !== at.x || p.y !== at.y || p.floor !== at.floor || back >= g.count) continue;
            back += ground.count;
            instance.entities.destroy(e);
          }
          if (back === 0) continue;
          inventory.give(g.entity, g.item, back);
          chat.system(`The ${nameOfItem(g.item)} crawls back into your pack.`, [g.entity]);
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
    const data = { current: ward.current, max: ward.max, thin: ward.current <= config.wardThin, weight: weight(id), claimed: claimantOf(id) !== undefined };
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
      sound('ward_warning', id);
    }
  };

  const wardSecond = (instance: MapInstance, id: EntityId) => {
    const w = weight(id);
    let acc = wardAcc.get(id) ?? 0;
    if (w > 0) {
      if (acc > 0) acc = 0;
      acc -= w * config.wardDrainPerWeight;
    } else if (claimantOf(id) === undefined) {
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
        for (const p of ctx.players()) if (!p.online) present.delete(p.characterId);
        for (const id of instance.entities.with(PlayerControlled)) {
          if (!online.has(id)) continue;
          if (!combat.isDead(id)) {
            wardSecond(instance, id);
            checkThin(id);
            checkClaim(instance, id);
          }
          sendWard(id); // the dead too: their relics and Claimant are gone, and the bar should say so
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
  // ENGINE-GAP: https://github.com/djcrafter999/flagstone-engine/issues/25. Remove when the engine can keep chosen resources through respawn.
  ctx.on(Respawned, (_instance, { entity }) => {
    const id = entity as EntityId;
    const ward = wardAtDeath.get(id);
    if (ward === undefined) return;
    wardAtDeath.delete(id);
    stats.set(id, 'ward', ward);
  });
  ctx.onPlayerLeave((_instance, entity) => wardAtDeath.delete(entity));

  // ---- R19-R22: the Claim ----

  /** Claims by character (entity ids change with every map), each with its Claimant and the carrier's last relic time. */
  interface Claim {
    claimant: EntityId;
    instance: MapInstance;
    /** Tick since which the carrier has carried no cursed relic, or null while they carry one (R21). */
    emptySince: number | null;
  }
  const claims = new Map<number, Claim>();
  /** Characters who came online at Ward 0: no Claimant before this tick (R22). */
  const claimNotBefore = new Map<number, number>();
  /** Characters seen online by the claim check (a lingering, disconnected character is not). */
  const present = new Set<number>();
  const charOf = (id: EntityId) => ctx.players().find((p) => p.entity === id)?.characterId;
  const entityOf = (char: number) => ctx.players().find((p) => p.characterId === char)?.entity;
  const carrierOf = (claimant: EntityId): EntityId | undefined => {
    for (const [char, c] of claims) if (c.claimant === claimant) return entityOf(char);
    return undefined;
  };
  function claimantOf(id: EntityId): EntityId | undefined {
    const char = charOf(id);
    return char === undefined ? undefined : claims.get(char)?.claimant;
  }

  // R19: a Claimant attacks only its carrier. Anyone may attack it.
  combat.addRule((attacker, target) => {
    if (npc.npcOf(attacker) !== config.claimant) return true;
    return carrierOf(attacker) === target;
  });

  const levelUp = (id: EntityId, level: number) => {
    // ENGINE-GAP: https://github.com/djcrafter999/flagstone-engine/issues/29. Remove when the engine can spawn an NPC at a given level.
    while (stats.level(id) < Math.min(level, stats.config.maxLevel)) stats.addXp(id, stats.xpToNext(stats.level(id)));
  };

  /** R19: the Claimant on the nearest free tile within 4 of the carrier, level +2, health x3, after its carrier. */
  const spawnClaimant = (instance: MapInstance, id: EntityId): boolean => {
    const char = charOf(id);
    const at = posOf(instance, id);
    if (char === undefined || at === undefined || claims.has(char)) return false;
    const tile = instance.findFreeTile(at);
    if (tile === null || Math.max(Math.abs(tile.x - at.x), Math.abs(tile.y - at.y)) > config.claimRadius) return false;
    const claimant = npc.spawn(instance, config.claimant, { x: tile.x, y: tile.y, floor: at.floor });
    if (claimant === null) return false;
    levelUp(claimant, stats.level(id) + config.claimantLevels);
    stats.addModifier(claimant, { source: 'curses:claim', target: 'health', mul: config.claimantHealth - 1 });
    stats.restore(claimant);
    claims.set(char, { claimant, instance, emptySince: null });
    particles?.attach(claimant, 'barrowtakers:fx_claimant');
    combat.setTarget(claimant, id);
    chat.system('Your Ward breaks. Something has come to claim what you carry.', [id]);
    sound('claimant_arrives', id, claimant);
    return true;
  };

  /** Ends a claim; `how` says why, for the lines and the quest (claim_survived). */
  const endClaim = (char: number, how: 'faded' | 'killed' | 'claimed' | 'gone') => {
    const c = claims.get(char);
    if (c === undefined) return;
    claims.delete(char);
    if (how !== 'killed' && c.instance.entities.exists(c.claimant) && npc.state(c.claimant) !== 'dead') npc.despawn(c.claimant);
    const id = entityOf(char);
    if (id === undefined) return;
    if (how === 'faded') {
      chat.system('With nothing left to claim, the Claimant loses your scent and fades.', [id]);
      sound('claimant_fades', id);
    }
    if ((how === 'faded' || how === 'killed') && !combat.isDead(id) && ctx.has('quests'))
      ctx.use('quests').progress(id, 'custom', 'claim_survived');
  };

  /**
   * Each second: Ward 0 with a cursed relic in the bag brings a Claimant (R19),
   * unless one is coming after an entry (R22). With nothing cursed there is
   * nothing to claim (and a Claimant would fade, R21).
   */
  function checkClaim(instance: MapInstance, id: EntityId) {
    const char = charOf(id);
    if (char === undefined) return;
    const atZero = (stats.resource(id, 'ward')?.current ?? 1) <= 0;
    if (!present.has(char)) {
      // R22: back in the world (or back online) at Ward 0: the Claimant comes 10 s later.
      present.add(char);
      if (atZero) claimNotBefore.set(char, instance.tick + instance.ticksFor(config.claimReturnMs));
    }
    if (!atZero) claimNotBefore.delete(char);
    if (!atZero || claims.has(char) || weight(id) <= 0) return;
    if (instance.tick < (claimNotBefore.get(char) ?? 0)) return;
    claimNotBefore.delete(char);
    spawnClaimant(instance, id);
  }

  // R21 (fade), R19 (Ward held at 0), and a carrier who changed map gets a new Claimant there.
  ctx.system(
    defineSystem({
      id: 'curses:claim',
      run: (instance: MapInstance) => {
        for (const [char, c] of [...claims]) {
          const id = entityOf(char);
          // R22: logged out (a character lingering after a disconnect counts as gone).
          if (id === undefined || ctx.players().find((p) => p.characterId === char)?.online !== true) {
            endClaim(char, 'gone');
            present.delete(char);
            continue;
          }
          const here = world.instanceOf(id);
          if (here !== instance) continue;
          if (c.instance !== instance || !instance.entities.exists(c.claimant) || npc.state(c.claimant) === 'dead') {
            // The carrier left the Claimant's map (it cannot follow through portals): it comes again here.
            if (c.instance.entities.exists(c.claimant) && npc.state(c.claimant) !== 'dead') npc.despawn(c.claimant);
            claims.delete(char);
            spawnClaimant(instance, id);
            continue;
          }
          if (combat.target(c.claimant) !== id) combat.setTarget(c.claimant, id);
          if ((stats.resource(id, 'ward')?.current ?? 0) > 0) stats.set(id, 'ward', 0);
          if (weight(id) > 0) c.emptySince = null;
          else if (c.emptySince === null) c.emptySince = instance.tick;
          else if (instance.tick - c.emptySince >= instance.ticksFor(config.claimFadeMs)) endClaim(char, 'faded');
        }
      },
    }),
  );

  // R20, R21: deaths of carriers and of Claimants.
  ctx.on(Died, (instance, { entity, killer, attackers }) => {
    const dead = entity as EntityId;
    const carrier = carrierOf(dead);
    if (carrier !== undefined) {
      // R21: killed. Its loot (grave-salt) drops by the npc module, owned by those who damaged it.
      const char = charOf(carrier);
      if (char !== undefined) endClaim(char, 'killed');
      stats.set(carrier, 'ward', config.wardAfterClaimantKilled);
      chat.system('The Claimant comes apart into grave-dust. Your Ward steadies.', [carrier]);
      for (const a of attackers as EntityId[])
        if (a !== carrier && instance.entities.has(a, PlayerControlled) && ctx.has('quests'))
          ctx.use('quests').progress(a, 'custom', 'claimant_helped');
      return;
    }
    if (!instance.entities.has(dead, PlayerControlled)) return;
    const char = charOf(dead);
    const c = char === undefined ? undefined : claims.get(char);
    if (char === undefined || c === undefined) return;
    if (killer === c.claimant) {
      // R20: the heaviest cursed relic (then the most valuable, then the first) goes back to the barrow.
      let worst: { item: string; weight: number; value: number } | undefined;
      for (const slot of slots(dead)) {
        if (slot === null) continue;
        const def = inventory.item(slot.item);
        const info = relicInfo(def?.tags);
        if (info?.cursed !== true) continue;
        const value = def?.value ?? 0;
        if (worst === undefined || info.weight > worst.weight || (info.weight === worst.weight && value > worst.value))
          worst = { item: slot.item, weight: info.weight, value };
      }
      if (worst !== undefined && inventory.take(dead, worst.item, 1))
        chat.system(`The Claimant takes the ${nameOfItem(worst.item)} back to the barrow.`, [dead]);
      wardAtDeath.set(dead, config.wardAfterClaimed);
    }
    endClaim(char, 'claimed');
  });

  // R22: logging out takes the Claimant away; entering at Ward 0 brings one after 10 s.
  ctx.onPlayerLeave((_i, id) => {
    const char = charOf(id);
    if (char === undefined) return;
    endClaim(char, 'gone');
    present.delete(char);
    claimNotBefore.delete(char);
  });

  ctx.command({
    name: 'curses:claim',
    role: 'admin',
    usage: '<player>',
    description: "Sets a character's Ward to 0 and sends their Claimant now (testing).",
    run: ([who = '']) => {
      const p = ctx.findPlayer(who);
      const instance = p === undefined ? undefined : world.instanceOf(p.entity);
      if (p === undefined || instance === undefined) return { ok: false, output: `No playing character named '${who}'.` };
      stats.set(p.entity, 'ward', 0);
      claimNotBefore.delete(p.characterId);
      return spawnClaimant(instance, p.entity) ? { ok: true, output: 'The Claimant comes.' } : { ok: false, output: 'No Claimant could come.' };
    },
  });

  // ---- R27, R30: the cleansing rite ----

  type Spot = { x: number; y: number; floor: number };
  interface Rite {
    instance: MapInstance;
    item: string;
    slot: number;
    fee: number;
    weight: number;
    /** Tick by which a circle must be reached. */
    reachBy: number;
    circle: Spot | null;
    /** Tick the player stepped onto the circle. */
    since: number;
  }
  const rites = new Map<EntityId, Rite>();
  const dialogue = ctx.use('dialogue');

  const posOf = (instance: MapInstance, id: EntityId): Spot | undefined => {
    const p = instance.entities.get(id, Position);
    return p === undefined ? undefined : { x: p.x, y: p.y, floor: p.floor ?? 0 };
  };
  const onCircle = (instance: MapInstance, at: Spot): boolean =>
    instance.map.meta.layers.some((layer) => {
      const gid = instance.tileAt(at.x, at.y, at.floor, layer.id);
      return gid !== 0 && tileProperties(world.project, instance.map, gid).tags.includes('saltwell_circle');
    });
  const same = (a: Spot | null, b: Spot | null) => a !== null && b !== null && a.x === b.x && a.y === b.y && a.floor === b.floor;
  const slots = (id: EntityId) => world.instanceOf(id)?.entities.get(id, Bag)?.slots ?? [];
  const twinOf = (item: string) => `${item}_clean`;
  const feeOf = (item: string) => Math.floor((inventory.item(item)?.value ?? 0) * config.cleanseFee);
  const ms = (instance: MapInstance, ticks: number) => Math.max(0, Math.round((ticks * 1000) / world.tickRate));
  const nameOfItem = (item: string) => inventory.item(item)?.name ?? item;

  // ---- R28, R29: names and name-rank ----
  const flags = ctx.use('flags');
  const nameFlag = (item: string) => `name_${item.split(':')[1] ?? item}`;
  /** Name-rank: how many kings' names the character has learned (R29). */
  const nameRank = (id: EntityId) => Object.keys(flags.all(id, 'name_')).filter((f) => f !== 'name_rank').length;

  /** The king a relic belonged to: its clean twin's tag besides `relic` and `clean` (R15). */
  const kingOf = (item: string) => inventory.item(twinOf(item))?.tags.find((t) => t !== 'relic' && t !== 'clean');
  /** How many names each king hid in his grave-goods (relics with `whispers:`), counted once from content. */
  let namesPerKing: Map<string, number> | undefined;
  const namesOf = (king: string) => {
    if (namesPerKing === undefined) {
      namesPerKing = new Map();
      for (const id of world.project.content.get('items')?.keys() ?? []) {
        const info = relicInfo(inventory.item(id)?.tags);
        const k = info?.cursed === true && info.whispers !== undefined ? kingOf(id) : undefined;
        if (k !== undefined) namesPerKing.set(k, (namesPerKing.get(k) ?? 0) + 1);
      }
    }
    return namesPerKing.get(king) ?? 0;
  };
  /** How many clean relics there are to catalogue (37), counted once from content. */
  let cleanCount: number | undefined;
  const cleanRelics = () => {
    cleanCount ??= [...(world.project.content.get('items')?.keys() ?? [])].filter((i) => relicInfo(inventory.item(i)?.tags)?.clean === true).length;
    return cleanCount;
  };
  /** "Hrothmund's", or for the two kings of Twinbarrow (tag `twins`), "the Twin Kings'". */
  const possessive = (king: string) => (king === 'twins' ? "the Twin Kings'" : `${king.charAt(0).toUpperCase() + king.slice(1)}'s`);

  /**
   * On the first cleanse of a relic that holds a name: the flag, the rank, the king's own
   * count (`names_<king>`, for quests) and the whisper (R29).
   */
  const learnName = (id: EntityId, item: string) => {
    const whispers = relicInfo(inventory.item(item)?.tags)?.whispers;
    if (whispers === undefined || flags.is(id, nameFlag(item))) return;
    flags.set(id, nameFlag(item), 1);
    flags.set(id, 'name_rank', nameRank(id));
    chat.system(`As the strings leave it, the ${nameOfItem(item)} whispers a name: ${whispers}.`, [id]);
    const king = kingOf(item);
    if (king === undefined) return;
    sound(`name_${king}`, id); // R29: a voice says the name, pitched per king
    const known = flags.add(id, `names_${king}`);
    chat.system(`You have learned one of ${possessive(king)} names (${known} of ${namesOf(king)}).`, [id]);
  };

  /** The relics a player can put down: cursed, with a clean twin; `needs` > 0 when their name-rank is too low (R28). */
  const cleansable = (id: EntityId) => {
    const rank = nameRank(id);
    return slots(id).flatMap((slot, i) => {
      if (slot === null) return [];
      const info = relicInfo(inventory.item(slot.item)?.tags);
      if (info?.cursed !== true || inventory.item(twinOf(slot.item)) === undefined) return [];
      return [{ slot: i, item: slot.item, name: nameOfItem(slot.item), weight: info.weight, fee: feeOf(slot.item), needs: info.rank > rank ? info.rank : 0 }];
    });
  };

  const nearCleanser = (instance: MapInstance, id: EntityId) => {
    const me = posOf(instance, id);
    if (me === undefined) return false;
    return npc.list(instance).some((e) => {
      if (npc.npcOf(e) !== config.cleanser) return false;
      const p = posOf(instance, e);
      return p !== undefined && p.floor === me.floor && Math.max(Math.abs(p.x - me.x), Math.abs(p.y - me.y)) <= config.cleanserRange;
    });
  };

  // q_the_claim: Hessel thins the Ward of a carrier to nothing, and the Claim follows within a second (R19).
  dialogue.condition('carries_cursed', ({ player }) => weight(player) > 0);
  dialogue.action('ward_test', ({ player }) => {
    if (weight(player) > 0) stats.set(player, 'ward', 0);
  });

  // Hessel's dialogue runs this to open the panel.
  dialogue.action('curses:cleansing', ({ player }) => {
    ctx.notify(CleansingOffer, { relics: cleansable(player) }, [player]);
  });

  ctx.command({
    name: 'curses:cleansing',
    role: 'admin',
    usage: '<player>',
    description: "Opens Hessel's cleansing panel for a player, wherever they stand.",
    run: ([who = '']) => {
      const p = ctx.findPlayer(who);
      if (p === undefined) return { ok: false, output: `No playing character named '${who}'.` };
      const relics = cleansable(p.entity);
      ctx.notify(CleansingOffer, { relics }, [p.entity]);
      return { ok: true, output: `Offered ${relics.length} relics.` };
    },
  });

  const endRite = (id: EntityId, why: string | null) => {
    const r = rites.get(id);
    if (r === undefined) return;
    rites.delete(id);
    if (why === null) return;
    inventory.addCurrency(id, r.fee);
    chat.system(`The rite is broken: ${why}. Mother Hessel returns your ${r.fee} groats.`, [id]);
    ctx.notify(RiteChanged, { state: 'cancelled', item: r.item, leftMs: 0 }, [id]);
  };

  ctx.intent(CleanseIntent, (instance, id, { slot }) => {
    if (rites.has(id)) return reject('rite_in_progress');
    if (!nearCleanser(instance, id)) return reject('too_far');
    const offer = cleansable(id).find((o) => o.slot === slot);
    if (offer === undefined) return reject('not_cleansable');
    if (offer.needs > 0) return reject('needs_names');
    if (offer.fee > 0 && !inventory.addCurrency(id, -offer.fee)) return reject('no_money');
    rites.set(id, {
      instance,
      item: offer.item,
      slot,
      fee: offer.fee,
      weight: offer.weight,
      reachBy: instance.tick + instance.ticksFor(config.riteReachMs),
      circle: null,
      since: 0,
    });
    chat.system(`You pay ${offer.fee} groats. Step onto a free circle within ${Math.round(config.riteReachMs / 1000)} seconds with the ${offer.name}.`, [id]);
    ctx.notify(RiteChanged, { state: 'reach', item: offer.item, leftMs: config.riteReachMs }, [id]);
    return OK;
  });

  /** Swaps the cursed relic for its clean twin, in the same bag slot when it can (R27), and pays the XP (R30). */
  const finish = (id: EntityId, r: Rite) => {
    rites.delete(id);
    if (!inventory.take(id, r.item, 1)) return;
    inventory.give(id, twinOf(r.item), 1);
    const now = slots(id);
    const at = now.findIndex((s) => s?.item === twinOf(r.item));
    if (at >= 0 && at !== r.slot && now[r.slot] === null)
      // ENGINE-GAP: https://github.com/djcrafter999/flagstone-engine/issues/30. Remove when the engine can replace an item in a given bag slot.
      world.intents.handle(r.instance, { entity: id, seq: 0, name: 'inventory:move', data: { from: { bag: at }, to: { bag: r.slot } } });
    if (ctx.has('quests')) {
      const quests = ctx.use('quests');
      quests.progress(id, 'custom', 'cleansed');
      // Per relic too, for quests that want one piece cleansed by the taker's own rite (q_crown_whole).
      quests.progress(id, 'custom', `cleansed_${r.item.split(':')[1] ?? r.item}`);
      // The Cleansing Contract: a relic of a commissioned family (R26). Its reward goes by the lowest tier counted.
      const info = relicInfo(inventory.item(r.item)?.tags);
      if (commissioned(info?.family)) {
        if (quests.state(id, CONTRACT) === 'active') {
          const tier = tierOf(info?.rank ?? 0);
          const was = flags.get(id, 'contract_tier');
          if (was === 0 || tier < was) flags.set(id, 'contract_tier', tier);
        }
        quests.progress(id, 'custom', 'cleansed_commissioned');
      }
    }
    const xp = config.cleanseXpPerWeight * r.weight;
    if (xp > 0) stats.addXp(id, xp);
    chat.system(`The salt takes the strings from the ${nameOfItem(r.item)}. It is clean.`, [id]);
    const here = posOf(r.instance, id);
    sound('salt_hiss', id, id);
    if (here !== undefined) particles?.burst('barrowtakers:fx_cleanse', { ...here, map: r.instance.mapId, instance: r.instance.instanceKey });
    learnName(id, r.item);
    ctx.notify(RiteChanged, { state: 'done', item: r.item, leftMs: 0 }, [id]);
  };

  ctx.system(
    defineSystem({
      id: 'curses:rite',
      run: (instance: MapInstance) => {
        for (const [id, r] of [...rites]) {
          if (r.instance !== instance) continue;
          // The relic must still be in the bag; follow it if it moved slots.
          const bag = slots(id);
          if (bag[r.slot]?.item !== r.item) {
            const moved = bag.findIndex((s) => s?.item === r.item);
            if (moved < 0) {
              endRite(id, 'the relic left your bag');
              continue;
            }
            r.slot = moved;
          }
          const at = posOf(instance, id);
          if (at === undefined) continue;
          if (r.circle === null) {
            const taken = [...rites.values()].some((o) => o !== r && o.instance === instance && same(o.circle, at));
            if (onCircle(instance, at) && !taken) {
              r.circle = at;
              r.since = instance.tick;
              const need = config.riteMsPerWeight * r.weight;
              chat.system(`Mother Hessel rings the bell. Stand still for ${Math.round(need / 1000)} seconds.`, [id]);
              ctx.notify(RiteChanged, { state: 'stand', item: r.item, leftMs: need }, [id]);
              sound('rite_toll', id, id);
            } else if (instance.tick >= r.reachBy) endRite(id, 'you did not reach a circle in time');
            continue;
          }
          if (!same(r.circle, at)) {
            endRite(id, 'you stepped off the circle');
            continue;
          }
          const need = instance.ticksFor(config.riteMsPerWeight * r.weight);
          const done = instance.tick - r.since;
          if (done >= need) {
            finish(id, r);
            continue;
          }
          if (done > 0 && done % instance.ticksFor(5000) === 0) sound('rite_toll', id, id); // the hand-bell, once per 5 s
          if (done % instance.ticksFor(1000) === 0)
            ctx.notify(RiteChanged, { state: 'stand', item: r.item, leftMs: ms(instance, need - done) }, [id]);
        }
      },
    }),
  );
  ctx.on(Died, (_instance, { entity }) => endRite(entity as EntityId, 'you died'));
  ctx.onPlayerLeave((_instance, id) => endRite(id, 'you left'));

  // Quests: a cursed relic sold to the fence counts as `sold_to_fence` (q_two_ways).
  ctx.on(ItemSold, (_instance, { player, shop, item, count }) => {
    if (shop !== config.fence || relicInfo(inventory.item(item)?.tags)?.cursed !== true || !ctx.has('quests')) return;
    ctx.use('quests').progress(player as EntityId, 'custom', 'sold_to_fence', count);
  });

  // Coins at the fence and every shop.
  ctx.on(ItemSold, (_instance, { player }) => sound('coins', player as EntityId));

  // ---- R26: market days and commissions ----
  // Server time is counted in the module's store a second at a time, so a market day runs on across
  // restarts (the world's tick starts again at 0) and its commissions are kept.
  interface Market {
    day: number;
    families: Family[];
    elapsedMs: number;
    /** All server time counted so far, across restarts (contracts' cooldowns). */
    clockMs?: number;
  }
  let market = ctx.store.get('market') as Market | undefined;
  const saveMarket = () => ctx.store.set('market', market);
  const familiesText = (fs: readonly Family[]) => fs.map(familyName).join(' and ');
  const leftOfDay = () => Math.max(0, config.marketDayMs - (market?.elapsedMs ?? 0));
  const hours = (msLeft: number) => {
    const m = Math.ceil(msLeft / 60_000);
    return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
  };
  // Its own stream from the world's seed, so rolling a day does not shift the world's other rolls.
  const marketSeed = world.rng.state()[0];
  const rollMarket = () => {
    const day = (market?.day ?? 0) + 1;
    const rng = new Rng((marketSeed + day * 0x9e3779b1) >>> 0);
    const first = FAMILIES[rng.int(0, FAMILIES.length - 1)] as Family;
    const rest = FAMILIES.filter((f) => f !== first);
    const second = rest[rng.int(0, rest.length - 1)] as Family;
    market = { day, families: [first, second], elapsedMs: 0, clockMs: market?.clockMs ?? 0 };
    saveMarket();
    chat.system(
      `A new market day. Ilberd Quennell's patrons want ${familiesText(market.families)} relics: he pays half again for them cleansed.`,
      'all',
    );
    sound('market_bell', 'all'); // R26: the commission announced
  };
  let marketTick = -1;
  ctx.system(
    defineSystem({
      id: 'curses:market',
      run: (instance: MapInstance) => {
        // Once per world tick, whichever instance runs first.
        if (marketTick === world.tick) return;
        marketTick = world.tick;
        if (market === undefined) return rollMarket();
        if (instance.tick % instance.ticksFor(1000) !== 0) return;
        market.elapsedMs += 1000;
        market.clockMs = (market.clockMs ?? 0) + 1000;
        if (market.elapsedMs >= config.marketDayMs) rollMarket();
        else if (market.elapsedMs % 10_000 === 0) saveMarket();
      },
    }),
  );
  /** The family of a clean relic: its cursed twin's (R15). */
  const familyOfClean = (item: string) => relicInfo(inventory.item(item.replace(/_clean$/, ''))?.tags)?.family;
  const commissioned = (family: Family | undefined) => family !== undefined && (market?.families.includes(family) ?? false);

  // The bonus: half the value again for each commissioned clean relic sold to Quennell.
  ctx.on(ItemSold, (_instance, { player, shop, item, count }) => {
    if (shop !== config.antiquarian || relicInfo(inventory.item(item)?.tags)?.clean !== true) return;
    if (!commissioned(familyOfClean(item))) return;
    const bonus = Math.floor((inventory.item(item)?.value ?? 0) * config.commissionBonus) * count;
    if (bonus <= 0) return;
    inventory.addCurrency(player as EntityId, bonus);
    chat.system(`Quennell adds ${bonus} groats: the ${nameOfItem(item)} is on commission.`, [player as EntityId]);
  });

  // Quennell's Catalogue: each clean relic sold to him sets `cat_<relic>` and counts `sold_family_clean_<family>`.
  ctx.on(ItemSold, (_instance, { player, shop, item, count }) => {
    if (shop !== config.antiquarian || relicInfo(inventory.item(item)?.tags)?.clean !== true || count <= 0) return;
    const id = player as EntityId;
    flags.set(id, `cat_${(item.split(':')[1] ?? item).replace(/_clean$/, '')}`, 1);
    // Every clean relic there is, catalogued: the title "Keeper of the Catalogue".
    if (!flags.is(id, config.catalogueTitle) && Object.keys(flags.all(id, 'cat_')).length >= cleanRelics()) {
      flags.set(id, config.catalogueTitle, 1);
      chat.system('Every piece in Quennell\'s catalogue has your name beside it. You are a Keeper of the Catalogue.', [id]);
    }
    const family = familyOfClean(item);
    if (family !== undefined && ctx.has('quests')) ctx.use('quests').progress(id, 'custom', `sold_family_clean_${family}`, count);
  });

  dialogue.condition('commissioned', ({ args }) => commissioned((args as { family?: Family }).family));

  const commissionsLine = () =>
    market === undefined
      ? 'No market day has begun yet.'
      : `Market day ${market.day}: Quennell's patrons want ${familiesText(market.families)}. The day turns in ${hours(leftOfDay())}.`;
  // R26's `/commissions` (command names must start with the module's id: engine-notes.md, Engine gaps).
  ctx.command({
    // ENGINE-GAP: https://github.com/djcrafter999/flagstone-engine/issues/8. Remove when the engine can give a player command a short name (/commissions).
    name: 'curses:commissions',
    role: 'player',
    usage: '',
    description: "What Quennell's patrons pay extra for today, and how long the market day has left.",
    run: () => ({ ok: true, output: commissionsLine() }),
  });
  ctx.command({
    name: 'curses:market',
    role: 'admin',
    usage: 'roll',
    description: 'Starts a new market day now, with new commissions (testing).',
    run: ([what = '']) => {
      if (what !== 'roll') return { ok: false, output: 'Usage: curses:market roll' };
      rollMarket();
      return { ok: true, output: commissionsLine() };
    },
  });

  // ---- Repeatable contracts (story.md, Repeatable contracts) ----
  // A contract may be taken again once its wait has passed since it was last handed in: an hour of server
  // time (`everyMs`), or a new market day (`perMarketDay`). The hand-in time is kept in the character's
  // flags (`contract_<quest>`: server seconds; `contract_day_<quest>`: the market day), set by `contractDone`.
  const clockMs = () => market?.clockMs ?? 0;
  const questName = (quest: string) => quest.split(':')[1] ?? quest;
  const contractOpen = (id: EntityId, quest: string, everyMs: number | undefined, perMarketDay: boolean) => {
    const name = questName(quest);
    if (perMarketDay) return flags.get(id, `contract_day_${name}`) !== (market?.day ?? 0);
    if (!flags.is(id, `contract_${name}`)) return true;
    return clockMs() >= (flags.get(id, `contract_${name}`) - 1) * 1000 + (everyMs ?? 0);
  };
  dialogue.condition('contract_open', ({ player, args }) => {
    const a = args as { quest?: string; everyMs?: number; perMarketDay?: boolean };
    return a.quest !== undefined && contractOpen(player, a.quest, a.everyMs, a.perMarketDay === true);
  });
  const contractDone = (id: EntityId, quest: string) => {
    const name = questName(quest);
    if (quest === CONTRACT) flags.set(id, 'contract_tier', 0);
    // Stored +1 s so a hand-in at server time 0 still counts as handed in (a flag of 0 is unset).
    flags.set(id, `contract_${name}`, Math.floor(clockMs() / 1000) + 1);
    flags.set(id, `contract_day_${name}`, market?.day ?? 0);
  };

  // ---- R43: /hawk <bag slot> <price> ----
  /** Where a player stands, for the hawk line: a named area of the map, else the map's name. */
  const placeOf = (id: EntityId): string => {
    const instance = world.instanceOf(id);
    const at = instance?.entities.get(id, Position);
    const place = instance?.map.meta.properties?.place as { name: string; areas?: { name: string; x: number; y: number; width: number; height: number }[] } | undefined;
    const area = place?.areas?.find((a) => at !== undefined && at.x >= a.x && at.x < a.x + a.width && at.y >= a.y && at.y < a.y + a.height);
    if (area !== undefined) return area.name;
    if (place !== undefined) return place.name;
    const name = (instance?.map.id ?? '').split(':')[1] ?? '';
    return name.split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  };
  /** World tick of each character's last hawk. */
  const lastHawk = new Map<number, number>();
  const hawk = (who: string, slotText: string, priceText: string): { ok: boolean; output: string } => {
    const p = ctx.findPlayer(who);
    if (p === undefined || !p.online) return { ok: false, output: 'Only a taker in the world can hawk.' };
    const slot = Number(slotText);
    const price = Number(priceText);
    if (slotText === '' || priceText === '' || !Number.isInteger(slot) || slot < 1 || !Number.isInteger(price) || price < 0)
      return { ok: false, output: 'Usage: /curses:hawk <bag slot, from 1> <price in groats>' };
    const stack = slots(p.entity)[slot - 1];
    if (stack === null || stack === undefined) return { ok: false, output: `Bag slot ${slot} is empty.` };
    const def = inventory.item(stack.item);
    const info = relicInfo(def?.tags);
    if (info === undefined) return { ok: false, output: `Only relics are hawked, and the ${def?.name ?? stack.item} is no relic.` };
    const last = lastHawk.get(p.characterId);
    const wait = last === undefined ? 0 : last + world.ticksFor(config.hawkEveryMs) - world.tick;
    if (wait > 0) return { ok: false, output: `Your voice needs a rest: hawk again in ${Math.ceil((wait * 1000) / world.tickRate / 1000)} s.` };
    lastHawk.set(p.characterId, world.tick);
    const family = info.family ?? familyOfClean(stack.item);
    const what = info.cursed
      ? `(${family === undefined ? 'cursed' : familyName(family)}, weight ${info.weight}, rank ${info.rank})`
      : `(clean${family === undefined ? '' : `, once ${familyName(family)}`})`;
    chat.system(`${p.name} hawks ${def?.name ?? stack.item} ${what} for ${price} groats at ${placeOf(p.entity)}.`, 'all');
    return { ok: true, output: 'Hawked.' };
  };
  ctx.command({
    // ENGINE-GAP: https://github.com/djcrafter999/flagstone-engine/issues/8. Remove when the engine can give a player command a short name (/hawk).
    name: 'curses:hawk',
    role: 'player',
    usage: '<bag slot> <price>',
    description: 'Offers a relic in your bag to every taker, once a minute.',
    run: ([slot = '', price = ''], actor) => hawk(actor.name, slot, price),
  });
  ctx.command({
    // ENGINE-GAP: https://github.com/djcrafter999/flagstone-engine/issues/8. Remove when /help can show a game's own page.
    name: 'curses:help',
    role: 'player',
    usage: '',
    description: 'How to sell relics to other takers.',
    run: () => ({ ok: true, output: MARKET_HELP }),
  });

  return {
    config,
    carried,
    weight,
    warded: (id) => [...warded(id)],
    evaluate: (id) => evaluate(id),
    claimed: (id) => claimantOf(id) !== undefined,
    claimant: (id) => claimantOf(id),
    clockMs: () => clockMs(),
    contractOpen: (id, quest, opts) => contractOpen(id, quest, opts.everyMs, opts.perMarketDay === true),
    contractDone: (id, quest) => contractDone(id, quest),
    contractTier: (id) => flags.get(id, 'contract_tier'),
    market: () => ({ day: market?.day ?? 0, families: market?.families ?? [], leftMs: leftOfDay() }),
    commissioned: (family) => commissioned(family),
    rite: (id) => {
      const r = rites.get(id);
      return r === undefined ? undefined : { item: r.item, slot: r.slot, fee: r.fee, circle: r.circle };
    },
  };
});
