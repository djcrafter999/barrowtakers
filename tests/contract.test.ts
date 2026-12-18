import { fileURLToPath } from 'node:url';
import { OpenDialogue } from '@flagstone-engine/dialogue/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { HESSEL } from '../map-scripts/marrowby.ts';
import { answer, cleanse, finishQuest, talkTo } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;
const CONTRACT = R('q_cleansing_contract');
const ASK = 'Is there contract work at the well?';
/** Two tier-1 relics of each family. */
const RELICS = {
  leaden: ['gull_brooch', 'silt_mirror'],
  brine: ['brine_torc', 'eel_bangle'],
  gnawing: ['whalebone_comb', 'otter_pin'],
  feeble: ['drowned_cup', 'heron_quill'],
  wightsworn: ['sea_glass_eye', 'sea_glass_eye'],
  whispering: ['reed_circlet', 'reed_circlet'],
} as const;

scenario('two commissioned cleanses complete the Cleansing Contract, another does not count, and it is taken once per market day', async (t) => {
  const world = await t.startGame(game);
  const curses = world.server.modules.use('curses');
  const quests = world.server.modules.use('quests');
  const inventory = world.server.modules.use('inventory');
  const ann = await world.bot('ann');
  const a = ann.self().id as EntityId;
  await world.advance({ ticks: 2 });
  finishQuest(world, a, R('q_two_ways'));
  const [wanted] = curses.market().families;
  const other = (Object.keys(RELICS) as (keyof typeof RELICS)[]).find((f) => !curses.market().families.includes(f));
  if (wanted === undefined || other === undefined) throw new Error('no market');
  const [one, two] = RELICS[wanted];
  const [stray] = RELICS[other];
  for (const r of [one, two, stray]) inventory.give(a, R(r), 1);
  inventory.addCurrency(a, 200);

  await talkTo(world, ann, R('mother_hessel'), HESSEL);
  await answer(world, ann, ASK);
  expect(quests.state(a, CONTRACT)).toBe('active');
  const progress = () => quests.objectives(a, CONTRACT)[0];

  await cleanse(world, ann, R(stray));
  expect(progress()?.current).toBe(0);
  await cleanse(world, ann, R(one));
  expect(progress()?.current).toBe(1);
  await cleanse(world, ann, R(two));
  expect(progress()?.text).toBe('Talk to Mother Hessel');

  // Handed in: 30 groats and 80 XP for tier 1.
  const groats = inventory.currency(a);
  await talkTo(world, ann, R('mother_hessel'), HESSEL);
  expect(quests.state(a, CONTRACT)).toBe('done');
  expect(inventory.currency(a)).toBe(groats + 30);
  await answer(world, ann, 'Continue');
  const offered = () => (world.server.world.instanceOf(a)?.entities.get(a, OpenDialogue)?.choices ?? []).includes(ASK);
  expect(offered()).toBe(false);

  // Not again this market day; again on the next.
  world.command('curses:market roll');
  await world.advance({ ticks: 2 });
  await talkTo(world, ann, R('mother_hessel'), HESSEL);
  expect(offered()).toBe(true);
});
