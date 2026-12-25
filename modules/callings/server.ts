import type {} from '@flagstone-engine/chat/shared';
import type {} from '@flagstone-engine/combat/shared';
import type {} from '@flagstone-engine/dialogue/shared';
import type {} from '@flagstone-engine/flags/shared';
import { Bag } from '@flagstone-engine/inventory/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { defineServer } from '@flagstone-engine/server';
import type {} from '@flagstone-engine/skills/shared';
import { LeveledUp } from '@flagstone-engine/stats/shared';
import { defineSystem, type MapInstance, PlayerControlled, Sprite } from '@flagstone-engine/sim';
import { CALLINGS, CallingChosen, type CallingId, type CallingsApi, callingsModule, Title } from './shared.ts';

const SOURCE = 'callings';
export const REFUSED = 'Your calling is written, taker. The Hall does not unwrite its ink.';

export const callings = defineServer(callingsModule, (ctx): CallingsApi => {
  const { config, world } = ctx;
  const stats = ctx.use('stats');
  const flags = ctx.use('flags');
  const inventory = ctx.use('inventory');
  const combat = ctx.use('combat');
  const skills = ctx.use('skills');
  const chat = ctx.use('chat');

  const calling = (id: EntityId): CallingId | undefined => {
    const value = flags.get(id, config.flag);
    return CALLINGS.find((c) => config.callings[c].value === value);
  };

  /** R2: every skill of the calling up to the character's level, and none of another calling's. */
  const teach = (id: EntityId, mine: CallingId, level = stats.level(id)) => {
    for (const c of CALLINGS) {
      for (const { level: at, skill } of config.callings[c].skills) {
        if (c !== mine) {
          if (skills.knows(id, skill)) skills.forget(id, skill);
        } else if (at <= level && !skills.knows(id, skill)) skills.learn(id, skill);
      }
    }
  };

  /** The calling's look (the sprite is made anew on each map, so this runs on every arrival). */
  const dress = (id: EntityId) => {
    const mine = calling(id);
    const sprite = mine === undefined ? undefined : config.callings[mine].sprite;
    const instance = world.instanceOf(id);
    const was = instance?.entities.get(id, Sprite);
    if (instance === undefined || sprite === undefined || was === undefined || was.spriteId === sprite) return;
    instance.entities.set(id, Sprite, { ...was, spriteId: sprite });
  };

  /** R3: the attribute bonus (modifiers are not saved, so this runs on every entry); Sling's range. */
  const apply = (id: EntityId) => {
    const mine = calling(id);
    stats.removeModifiers(id, SOURCE);
    if (mine === undefined) return;
    const c = config.callings[mine];
    stats.addModifier(id, { source: SOURCE, target: c.attribute, add: c.bonus });
    if (c.range !== undefined) combat.arm(id, { range: c.range });
    teach(id, mine);
  };

  /** Equips the item now in the bag into its slot, through the public move intent (no API for it). */
  const equip = (id: EntityId, item: string) => {
    const instance = world.instanceOf(id);
    const slot = inventory.item(item)?.slot;
    const at = instance?.entities.get(id, Bag)?.slots.findIndex((s) => s?.item === item) ?? -1;
    if (instance === undefined || slot === undefined || at < 0) return;
    world.intents.handle(instance, { entity: id, seq: 0, name: 'inventory:move', data: { from: { bag: at }, to: { equip: slot } } });
  };

  const choose = (id: EntityId, which: CallingId): boolean => {
    if (calling(id) !== undefined) {
      chat.system(REFUSED, [id]);
      return false;
    }
    const c = config.callings[which];
    flags.set(id, config.flag, c.value);
    for (const k of [{ item: c.weapon, count: 1, equip: true }, ...config.kit]) {
      inventory.give(id, k.item, k.count);
      if (k.equip) equip(id, k.item);
    }
    if (config.currency > 0) inventory.addCurrency(id, config.currency);
    apply(id);
    dress(id);
    stats.restore(id);
    chat.system(`You are a taker of the ${c.name}. Your kit is on you: C shows it, I opens your bag, K your skills.`, [id]);
    const instance = world.instanceOf(id);
    instance?.events.emit(CallingChosen, { entity: id, calling: which });
    return true;
  };

  // Titles: the first earned title in config order, kept on the Title component for the name tag.
  const title = (id: EntityId) => config.titles.find((t) => flags.is(id, t.flag))?.title;
  const showTitle = (instance: MapInstance, id: EntityId) => {
    // The store cannot drop a component, so an untitled character that had one keeps an empty title.
    const t = title(id) ?? '';
    const was = instance.entities.get(id, Title)?.title;
    if (t === (was ?? '')) return;
    instance.entities.set(id, Title, { title: t });
  };
  ctx.system(
    defineSystem({
      id: 'callings:titles',
      run: (instance: MapInstance) => {
        if (instance.tick % 10 !== 0) return;
        for (const id of instance.entities.with(PlayerControlled)) showTitle(instance, id as EntityId);
      },
    }),
  );

  ctx.onPlayerEnter((instance, id) => {
    apply(id);
    dress(id);
    showTitle(instance, id);
  });
  // Each map change makes the character anew, and combat arms it with the default range.
  ctx.onPlayerArrive((_i, id) => {
    dress(id);
    const mine = calling(id);
    const range = mine === undefined ? undefined : config.callings[mine].range;
    if (range !== undefined) combat.arm(id, { range });
  });
  // The event comes before the stats component holds the new level, so take the level from it.
  ctx.on(LeveledUp, (_i, { entity, level }) => {
    const mine = calling(entity as EntityId);
    if (mine !== undefined) teach(entity as EntityId, mine, level);
  });

  const dialogue = ctx.use('dialogue');
  const asCalling = (v: unknown): CallingId | undefined => CALLINGS.find((c) => c === v);
  dialogue.action('choose_calling', ({ player, args }) => {
    const which = asCalling(args.calling);
    if (which !== undefined) choose(player, which);
  });
  // `{ "check": "has_calling" }` (any), or with `args: { calling }` (that one).
  dialogue.condition('has_calling', ({ player, args }) => {
    const mine = calling(player);
    return args.calling === undefined ? mine !== undefined : mine === asCalling(args.calling);
  });

  ctx.command({
    name: 'callings:choose',
    role: 'admin',
    usage: '<player> <spade|bell|sling>',
    description: 'Chooses a calling for a character, as the Reeve would (refused if one is chosen).',
    run: ([who = '', which = '']) => {
      const p = ctx.findPlayer(who);
      if (p === undefined) return { ok: false, output: `No playing character named '${who}'.` };
      const c = asCalling(which);
      if (c === undefined) return { ok: false, output: `No calling '${which}'.` };
      return choose(p.entity, c) ? { ok: true, output: `${who} is a ${c}.` } : { ok: false, output: `${who} already has a calling.` };
    },
  });

  return { config, calling, choose, title };
});
