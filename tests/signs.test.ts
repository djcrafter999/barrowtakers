import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type {} from '@flagstone-engine/inventory/shared';
import { Emitters } from '@flagstone-engine/particles/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect, test } from 'vitest';
import { FAMILIES } from '../modules/curses/relics.ts';
import { carried, curseSigns, SIGN_FRAME } from '../modules/curses/signs.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const read = (path: string) => JSON.parse(readFileSync(new URL(`../content/${path}`, import.meta.url), 'utf8'));
const aura = (family: string) => `barrowtakers:fx_curse_${family}`;
const FRAME = { tileSize: 32, zoom: 1, originX: 0, originY: 0 };
const AT = { x: 10, y: 10 };

test("each family has a sign of its own, the picture on the taker's own chip (#237)", () => {
  const { animations } = read('sprites/bt-icons.sprite.json');
  for (const family of FAMILIES) {
    const { icon } = read(`statuses/curse_${family}.json`);
    expect(icon.sprite, family).toBe('barrowtakers:bt-icons');
    expect([SIGN_FRAME[family]], family).toEqual(animations[icon.animation].frames);
  }
  expect(new Set(Object.values(SIGN_FRAME)).size).toBe(FAMILIES.length);
});

test('all six signs at 2 stacks show at once, none over another, whatever the zoom (#237)', () => {
  const ids = FAMILIES.flatMap((f) => [aura(f), `${aura(f)}_more`]);
  for (const zoom of [0.5, 1, 2, 3]) {
    const items = curseSigns(ids, AT, { ...FRAME, zoom }, 12);
    const signs = items.flatMap((i) => (i.kind === 'sprite' ? [i] : []));
    expect(signs.map((s) => s.frame).sort()).toEqual(Object.values(SIGN_FRAME).sort());
    expect(items.filter((i) => i.kind === 'rect')).toHaveLength(FAMILIES.length);
    for (const [i, a] of signs.entries()) {
      expect((a.scale ?? 1) * 32 * zoom).toBe(16);
      for (const b of signs.slice(i + 1)) expect(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))).toBeGreaterThanOrEqual(18);
    }
  }
});

test('nothing about a curse on another taker needs movement or flashes: the signs are steady and the motes stay where they appear (#237)', () => {
  // The same emitters at the same place give the same signs: no clock goes in, and they are fully opaque.
  for (const item of curseSigns([aura('brine')], AT, FRAME, 12)) expect(item.alpha ?? 1).toBe(1);
  for (const family of FAMILIES)
    for (const suffix of ['', '_more']) {
      const def = read(`particles/fx_curse_${family}${suffix}.json`);
      expect([def.speed, def.gravity ?? 0], family + suffix).toEqual([0, 0]);
    }
});

test("curses and the Claimant show their particles to players who ask for less motion, and a curse's chip counts no seconds (barrowtakers#224)", () => {
  for (const family of FAMILIES) {
    for (const suffix of ['', '_more']) expect(read(`particles/fx_curse_${family}${suffix}.json`).essential, family + suffix).toBe(true);
    expect(read(`statuses/curse_${family}.json`).showTime, family).toBe(false);
  }
  expect(read('particles/fx_claimant.json').essential).toBe(true);
});

scenario("another taker's screen is told each curse and which are 2 stacks or more (#237)", async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const [ann, bea] = [await world.bot('ann'), await world.bot('bea')];
  const id = ann.self().id as EntityId;
  const seen = () => carried((bea.see(id) as { components?: Record<string, { ids?: string[] }> } | undefined)?.components?.[Emitters.id]?.ids ?? []);
  inventory.give(id, 'barrowtakers:gull_brooch', 1);
  inventory.give(id, 'barrowtakers:whalebone_comb', 2);
  await world.advance({ ticks: 3 });
  expect(seen()).toEqual([
    { family: 'leaden', more: false },
    { family: 'gnawing', more: true },
  ]);
  inventory.take(id, 'barrowtakers:whalebone_comb', 2);
  await world.advance({ ticks: 3 });
  expect(seen()).toEqual([{ family: 'leaden', more: false }]);
});
