import { fileURLToPath } from 'node:url';
import { Hit } from '@flagstone-engine/combat/shared';
import type {} from '@flagstone-engine/flags/shared';
import type {} from '@flagstone-engine/inventory/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { type MapInstance, Sprite } from '@flagstone-engine/sim';
import type {} from '@flagstone-engine/stats/shared';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { REEVE } from '../map-scripts/marrowby.ts';
import type {} from '../modules/callings/shared.ts';
import { answer, talkTo } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

scenario('a taker chooses the Sling at the Reeve, gets its kit and hits from 5 tiles, and cannot choose again (R1)', async (t) => {
  const world = await t.startGame(game);
  const { callings, inventory, flags, npc } = {
    callings: world.server.modules.use('callings'),
    inventory: world.server.modules.use('inventory'),
    flags: world.server.modules.use('flags'),
    npc: world.server.modules.use('npc'),
  };
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;

  await talkTo(world, ann, R('reeve_hasket'), REEVE);
  await answer(world, ann, 'The Sling');
  await answer(world, ann, 'Yes. The Sling.');
  expect(callings.calling(id)).toBe('sling');
  expect(flags.get(id, 'calling')).toBe(3);
  expect(inventory.equipped(id)).toMatchObject({ main_hand: R('leather_sling'), chest: R('waxed_jerkin') });
  expect(inventory.currency(id)).toBe(20);
  expect(ann.heard().some((l) => l.text.includes('You are a taker of the Sling.'))).toBe(true);

  // A second choice: the Reeve offers only the refusal, and the action itself refuses.
  await answer(world, ann, 'Continue');
  await answer(world, ann, 'Could I take up another calling?');
  expect(callings.choose(id, 'spade')).toBe(false);
  expect(world.command('callings:choose ann bell').ok).toBe(false);
  expect(callings.calling(id)).toBe('sling');
  expect(inventory.count(id, R('iron_spade')) + inventory.count(id, R('handbell'))).toBe(0);

  // Range 5 basic attacks, also after a map change.
  const shoot = async () => {
    world.command('teleport ann 20 30 0 barrowtakers:marrowby');
    await ann.waitFor(() => ann.mapId() === 'barrowtakers:marrowby' && ann.self().x === 20, { what: 'the Cross' });
    await world.advance({ ticks: 2 });
    const instance = world.server.world.instanceOf(id) as MapInstance;
    const crab = npc.spawn(instance, R('shore_crab'), { x: 25, y: 30, floor: 0 });
    expect(crab).toBeDefined();
    const hits: { ranged: boolean }[] = [];
    let listening = true;
    instance.events.on(Hit, (h) => {
      if (listening && h.attacker === id) hits.push(h);
    });
    expect(await ann.intent('combat:target', { entity: crab })).toEqual({ ok: true });
    // A swing can miss: give it a few swings to land one.
    for (let s = 0; s < 8 && hits.length === 0; s++) await world.advance({ seconds: 1 });
    listening = false;
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]?.ranged).toBe(true);
    expect(ann.self().x).toBe(20); // it never had to walk closer
    npc.despawn(crab as EntityId);
  };
  await shoot();
  world.command('teleport ann 40 31 0 barrowtakers:downs');
  await ann.waitFor(() => ann.mapId() === 'barrowtakers:downs', { what: 'the Downs' });
  await shoot();
});

// R3 with callings: +2 to the calling's attribute; the kit adds jerkin (defense +2, health +10) and the weapon.
const expected = (level: number, calling: 'spade' | 'bell' | 'sling') => {
  const base = 5 + (level - 1);
  const might = base + (calling === 'spade' ? 2 : 0);
  const nerve = base + (calling === 'bell' ? 2 : 0);
  const wit = base + (calling === 'sling' ? 2 : 0);
  const weapon = calling === 'bell' ? { attack: 2, focus: 10 } : { attack: 3, focus: 0 };
  return {
    might,
    nerve,
    wit,
    health: 60 + 10 * (level - 1) + 4 * might + 10,
    focus: 40 + 3 * (level - 1) + 3 * wit + weapon.focus,
    ward: 100 + 2 * nerve,
    attack: 4 + 1.5 * (level - 1) + might + 0.5 * wit + weapon.attack,
    defense: 2 + (level - 1) + 0.5 * nerve + 2,
  };
};

scenario('each calling has the R3 stats at levels 1 and 10, bonuses kept over a re-entry (R3)', async (t) => {
  const world = await t.startGame(game);
  let stats = world.server.modules.use('stats');
  const callings = world.server.modules.use('callings');
  const names = ['spade', 'bell', 'sling'] as const;
  const read = (id: EntityId) =>
    Object.fromEntries(['might', 'nerve', 'wit', 'health', 'focus', 'ward', 'attack', 'defense'].map((s) => [s, stats.value(id, s)]));
  for (const calling of names) {
    const bot = await world.bot(calling);
    const id = bot.self().id as EntityId;
    expect(callings.choose(id, calling)).toBe(true);
    expect(read(id)).toEqual(expected(1, calling));
    while (stats.level(id) < 10) stats.addXp(id, stats.xpToNext(stats.level(id)));
    expect(read(id)).toEqual(expected(10, calling));
  }
  expect(expected(1, 'spade')).toMatchObject({ might: 7, health: 98, attack: 16.5 });

  // Modifiers are not saved: the bonus comes back when the character enters the world again.
  await world.restart();
  stats = world.server.modules.use('stats');
  for (const calling of names) {
    const bot = await world.bot(calling);
    await world.advance({ ticks: 2 });
    expect(read(bot.self().id as EntityId)).toEqual(expected(10, calling));
  }
});

scenario('a taker wears the look of their calling, also after a map change', async (t) => {
  const world = await t.startGame(game);
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  const look = () => (world.server.world.instanceOf(id) as MapInstance).entities.get(id, Sprite)?.spriteId;
  expect(look()).toBe(R('character'));

  expect(world.command('callings:choose ann spade').ok).toBe(true);
  expect(look()).toBe(R('bt-taker_spade'));

  world.command('teleport ann 5 5 0 barrowtakers:downs');
  await ann.waitFor(() => ann.mapId() === 'barrowtakers:downs', { what: 'the Downs' });
  expect(look()).toBe(R('bt-taker_spade'));

  const bea = await world.bot('bea');
  const beaId = bea.self().id as EntityId;
  expect(world.command('callings:choose bea bell').ok).toBe(true);
  expect((world.server.world.instanceOf(beaId) as MapInstance).entities.get(beaId, Sprite)?.spriteId).toBe(R('bt-taker_bell'));
});
