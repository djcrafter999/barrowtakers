import { fileURLToPath } from 'node:url';
import type {} from '@flagstone-engine/flags/shared';
import { Bag } from '@flagstone-engine/inventory/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import type {} from '../modules/curses/shared.ts';
import { relicInfo } from '../modules/curses/relics.ts';
import { cleanse, offer } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;
const HALVES = [R('crown_half_sun'), R('crown_half_moon')];

scenario('the crown halves are weight-4, rank-28 grasping crown relics worth 600, with clean twins that hold no name (R5, R15)', async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  for (const [half, family] of [[HALVES[0], 'wightsworn'], [HALVES[1], 'whispering']] as const) {
    const item = inventory.item(half);
    expect([...(item?.tags ?? [])].sort()).toEqual(['relic', 'cursed', family, 'weight4', 'rank28', 'grasping', 'crown'].sort());
    expect(item?.value).toBe(600);
    expect(item?.description).toContain('Saelred');
    const clean = inventory.item(`${half}_clean`);
    expect([...(clean?.tags ?? [])].sort()).toEqual(['clean', 'relic', 'saelred']);
    expect(clean?.value).toBe(600);
  }
});

scenario('a rank-27 taker cannot cleanse a crown half; at rank 28 the rite goes through and gives no name (R28, R29)', async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const flags = world.server.modules.use('flags');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  // Twenty-seven real names: the first relics that whisper one.
  const named = [...(world.server.world.project.content.get('items')?.keys() ?? [])]
    .filter((i) => relicInfo(inventory.item(i)?.tags)?.cursed === true && relicInfo(inventory.item(i)?.tags)?.whispers !== undefined)
    .map((i) => `name_${i.split(':')[1]}`);
  expect(named.length).toBe(30);
  for (const f of named.slice(0, 27)) flags.set(id, f, 1);
  flags.set(id, 'name_rank', 27);
  inventory.give(id, HALVES[0] as string, 1);
  inventory.addCurrency(id, 1000);

  const relics = await offer(world, ann);
  expect(relics.find((r) => r.item === HALVES[0])).toMatchObject({ needs: 28 });
  const slot = world.server.world.instanceOf(id)?.entities.get(id, Bag)?.slots.findIndex((s) => s?.item === HALVES[0]) ?? -1;
  expect(await ann.intent('curses:cleanse', { slot })).toMatchObject({ ok: false, code: 'needs_names' });
  expect(inventory.currency(id)).toBe(1000);

  flags.set(id, named[27] as string, 1);
  flags.set(id, 'name_rank', 28);
  await cleanse(world, ann, HALVES[0] as string);
  expect(inventory.count(id, `${HALVES[0]}_clean`)).toBe(1);
  expect(inventory.currency(id)).toBe(1000 - 240); // 40% of 600
  expect(flags.get(id, 'name_rank')).toBe(28);
});
