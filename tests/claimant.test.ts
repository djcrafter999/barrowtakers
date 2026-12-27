import { fileURLToPath } from 'node:url';
import { Bag, GroundItem } from '@flagstone-engine/inventory/shared';
import type {} from '../modules/callings/shared.ts';
import type { EntityId } from '@flagstone-engine/schema';
import type { MapInstance } from '@flagstone-engine/sim';
import { Position } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import type { TestWorld } from '@flagstone-engine/testkit';
import { expect } from 'vitest';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

/** Ann carries relics on Market Cross with Bob beside her; both can take a beating. */
async function setUp(world: TestWorld, relics: string[]) {
  const stats = world.server.modules.use('stats');
  const inventory = world.server.modules.use('inventory');
  const ann = await world.bot('ann');
  const bob = await world.bot('bob');
  const a = ann.self().id as EntityId;
  const b = bob.self().id as EntityId;
  for (const id of [a, b]) {
    stats.addModifier(id, { source: 'test', target: 'health', add: 5000 });
    stats.restore(id);
  }
  for (const r of relics) inventory.give(a, R(r), 1);
  world.command('teleport ann 30 30');
  world.command('teleport bob 32 30');
  await world.advance({ seconds: 1.1 }); // in the world a moment (R22's wait is for entering at Ward 0)
  const instance = world.server.world.instanceOf(a) as MapInstance;
  return { ann, bob, a, b, instance };
}

/** Puts a bot on a free tile next to an entity. */
async function beside(world: TestWorld, bot: Awaited<ReturnType<TestWorld['bot']>>, e: EntityId) {
  const instance = world.server.world.instanceOf(e) as MapInstance;
  const p = instance.entities.get(e, Position);
  const tile = p === undefined ? null : instance.findFreeTile({ x: p.x, y: p.y + 1, floor: p.floor });
  if (tile === null) throw new Error('no room');
  world.command(`teleport ${bot.self().name} ${tile.x} ${tile.y}`);
  await world.advance({ ticks: 2 });
}

scenario('at Ward 0 a Claimant comes within 4 tiles, level +2 and health x3, hits only its carrier, and a bystander can hit it safely (R19)', async (t) => {
  const world = await t.startGame(game);
  const stats = world.server.modules.use('stats');
  const curses = world.server.modules.use('curses');
  const combat = world.server.modules.use('combat');
  const { ann, bob, a, b, instance } = await setUp(world, ['gull_brooch']);
  world.command('stats:set ann ward 0');
  await world.advance({ seconds: 1.1 });
  const claimant = curses.claimant(a);
  expect(claimant).toBeDefined();
  const c = claimant as EntityId;
  const at = instance.entities.get(c, Position);
  const me = instance.entities.get(a, Position);
  expect(Math.max(Math.abs((at?.x ?? 99) - (me?.x ?? 0)), Math.abs((at?.y ?? 99) - (me?.y ?? 0)))).toBeLessThanOrEqual(4);
  expect(stats.level(c)).toBe(stats.level(a) + 2);
  // It appears at that level: no "Level N!" floats over it (flagstone-engine#29).
  expect(bob.events().filter((e) => e.name === 'stats:leveledUp')).toEqual([]);
  // A normal level-3 NPC: 60 + 20 + 4 x 7 = 108 health; the Claimant has three times that.
  expect(stats.resource(c, 'health')?.max).toBe(3 * 108);

  // Bob strikes it; it never turns on him, and he takes nothing from it.
  await beside(world, bob, c);
  expect(await bob.intent('combat:target', { entity: c })).toEqual({ ok: true });
  const bobFull = stats.resource(b, 'health')?.current;
  const annFull = stats.resource(a, 'health')?.current ?? 0;
  await world.advance({ seconds: 12 });
  expect(combat.canAttack(c, b)).toBe(false);
  expect(combat.target(c)).toBe(a);
  expect(stats.resource(b, 'health')?.current).toBe(bobFull);
  expect(stats.resource(c, 'health')?.current).toBeLessThan(3 * 108);
  expect(stats.resource(a, 'health')?.current ?? 0).toBeLessThan(annFull);
  // Nothing lifts the Ward while it lives: salt and the bell are refused, Ward stays 0.
  expect(curses.claimed(a)).toBe(true);
  expect(stats.resource(a, 'ward')?.current).toBe(0);
  world.server.modules.use('inventory').give(a, R('grave_salt'), 1);
  const slot = (world.server.world.instanceOf(a)?.entities.get(a, Bag)?.slots ?? []).findIndex((s) => s?.item === R('grave_salt'));
  expect(await ann.intent('inventory:use', { bag: slot })).toEqual({ ok: true });
  world.server.modules.use('callings').choose(b, 'bell');
  while (stats.level(b) < 10) stats.addXp(b, stats.xpToNext(stats.level(b)));
  await world.advance({ ticks: 1 });
  world.command('stats:set bob ward 50');
  expect(await bob.intent('skills:use', { skill: R('passing_bell') })).toEqual({ ok: true });
  await world.advance({ seconds: 2.2 });
  expect(stats.resource(b, 'ward')?.current).toBe(60);
  expect(stats.resource(a, 'ward')?.current).toBe(0);
  expect(world.server.modules.use('inventory').count(a, R('grave_salt'))).toBe(1);
  // Only one at a time.
  expect(world.command('curses:claim ann').ok).toBe(false);
});

scenario('a Claimant that kills its carrier takes the heaviest relic back and leaves them Ward 50 (R20)', async (t) => {
  const world = await t.startGame(game);
  const stats = world.server.modules.use('stats');
  const inventory = world.server.modules.use('inventory');
  const curses = world.server.modules.use('curses');
  const { ann, a } = await setUp(world, ['gull_brooch', 'hrothmund_helm', 'sea_glass_eye']);
  expect(world.command('curses:claim ann').ok).toBe(true);
  stats.removeModifiers(a, 'test');
  world.command('stats:set ann health 1');
  await ann.waitFor(() => world.server.modules.use('combat').isDead(a), { what: 'the Claim', timeoutTicks: 400 });
  expect(inventory.count(a, R('hrothmund_helm'))).toBe(0);
  expect(inventory.count(a, R('gull_brooch'))).toBe(1);
  expect(inventory.count(a, R('sea_glass_eye'))).toBe(1);
  expect(ann.heard().some((l) => l.text === "The Claimant takes the Salt-King's Helm back to the barrow.")).toBe(true);
  expect(curses.claimed(a)).toBe(false);
  await world.advance({ seconds: 5.5 });
  await ann.waitFor(() => !world.server.modules.use('combat').isDead(ann.self().id as EntityId), { what: 'the respawn' });
  expect(stats.resource(ann.self().id as EntityId, 'ward')?.current).toBe(50);
  expect(curses.claimed(ann.self().id as EntityId)).toBe(false);
});

scenario('killing the Claimant drops grave-salt for whoever hurt it and sets Ward 40; a carrier with no relic for 3 s sees it fade with no loot (R21)', async (t) => {
  const world = await t.startGame(game);
  const stats = world.server.modules.use('stats');
  const inventory = world.server.modules.use('inventory');
  const curses = world.server.modules.use('curses');
  const { bob, a, instance } = await setUp(world, ['gull_brooch']);
  const salts = () =>
    instance.entities.with(GroundItem).filter((e) => instance.entities.get(e, GroundItem)?.item === R('grave_salt'));

  expect(world.command('curses:claim ann').ok).toBe(true);
  const c = curses.claimant(a) as EntityId;
  await beside(world, bob, c);
  expect(await bob.intent('combat:target', { entity: c })).toEqual({ ok: true });
  await world.advance({ seconds: 2 });
  stats.set(c, 'health', 1);
  await bob.waitFor(() => !curses.claimed(a), { what: 'the Claimant to die', timeoutTicks: 200 });
  await world.advance({ ticks: 2 });
  expect(stats.resource(a, 'ward')?.current).toBe(40);
  expect(salts()).toHaveLength(1);
  const owners = instance.entities.get(salts()[0] as EntityId, GroundItem)?.owners ?? [];
  expect(owners).toContain('bob');

  // Again; this time Ann sells her last relic (here: hands it in) and the Claimant fades after 3 s.
  expect(world.command('curses:claim ann').ok).toBe(true);
  const second = curses.claimant(a) as EntityId;
  inventory.take(a, R('gull_brooch'), 1);
  await world.advance({ seconds: 2.5 });
  expect(curses.claimant(a)).toBe(second);
  await world.advance({ seconds: 1 });
  expect(curses.claimed(a)).toBe(false);
  expect(instance.entities.exists(second)).toBe(false);
  expect(salts()).toHaveLength(1);
});

scenario('logging out takes the Claimant away; entering again at Ward 0 brings a new one after 10 s (R22)', async (t) => {
  const world = await t.startGame(game);
  const curses = world.server.modules.use('curses');
  const { ann, a, instance } = await setUp(world, ['gull_brooch']);
  expect(world.command('curses:claim ann').ok).toBe(true);
  const c = curses.claimant(a) as EntityId;
  ann.close();
  await world.advance({ seconds: 2 });
  expect(instance.entities.exists(c)).toBe(false);

  const again = await world.bot('ann');
  const id = again.self().id as EntityId;
  await world.advance({ seconds: 9 });
  expect(curses.claimed(id)).toBe(false);
  await world.advance({ seconds: 2 });
  expect(curses.claimed(id)).toBe(true);
});

scenario('while a Claimant is after a carrier their Ward bar says so (the screen-edge pulse), and it stops when the Claimant fades (#83)', async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const { ann, a } = await setUp(world, ['gull_brooch']);
  const claimed = () => (ann.events().filter((e) => e.name === 'curses:ward').at(-1)?.data as { claimed: boolean } | undefined)?.claimed;
  expect(claimed()).toBe(false);
  world.command('stats:set ann ward 0');
  await world.advance({ seconds: 2.1 });
  expect(world.server.modules.use('curses').claimant(a)).toBeDefined();
  expect(claimed()).toBe(true);
  inventory.take(a, R('gull_brooch'), 1);
  await world.advance({ seconds: 5 });
  expect(world.server.modules.use('curses').claimant(a)).toBeUndefined();
  expect(claimed()).toBe(false);
});
