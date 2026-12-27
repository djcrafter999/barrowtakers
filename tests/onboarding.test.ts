import { fileURLToPath } from 'node:url';
import type { Bot } from '@flagstone-engine/bots';
import { OpenDialogue } from '@flagstone-engine/dialogue/shared';
import type {} from '@flagstone-engine/npc/shared';
import type {} from '@flagstone-engine/quests/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { type MapInstance, Position } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import type { TestWorld } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { BRINEBARROW_MOUTH } from '../map-scripts/downs.ts';
import { EAST_GATE, HESSEL, PELL, QUENNELL, REEVE, TALLOW } from '../map-scripts/marrowby.ts';
import type {} from '../modules/tips/shared.ts';
import { answer, enterBrinebarrow, finishQuest, pickUp } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;
const idOf = (bot: Bot) => bot.self().id as EntityId;
const tipsOf = (bot: Bot) => bot.events().filter((e) => e.name === 'tips:show').map((e) => e.data as { tip: string; item?: string });
const open = (world: TestWorld, bot: Bot) => world.server.world.instanceOf(idOf(bot))?.entities.get(idOf(bot), OpenDialogue);

/** Walks up to someone (they may wander) and starts talking. No teleports. */
async function walkAndTalk(world: TestWorld, bot: Bot, who: string, near: { x: number; y: number }) {
  await bot.moveTo(near.x, near.y + 2);
  const npc = world.server.modules.use('npc');
  const instance = world.server.world.instanceOf(idOf(bot)) as MapInstance;
  const e = npc.list(instance).find((n) => npc.npcOf(n) === R(who));
  if (e === undefined) throw new Error(`${who} is not here`);
  for (let i = 0; i < 10; i++) {
    if ((await bot.intent('dialogue:talk', { entity: e })).ok) {
      await world.advance({ ticks: 1 });
      return;
    }
    const p = instance.entities.get(e, Position);
    const spot = p === undefined ? null : instance.findFreeTile({ x: p.x, y: p.y, floor: 0 });
    if (spot !== null) await bot.moveTo(spot.x, spot.y);
  }
  throw new Error(`could not reach ${who}`);
}

scenario('first-run tips: the welcome, the Wake, a curse and the Ward each show once a visit, and never after First Lift', async (t) => {
  const world = await t.startGame(game);
  const ann = await world.bot('ann');
  const bob = await world.bot('bob');
  await world.advance({ ticks: 2 });
  expect(tipsOf(ann)).toEqual([{ tip: 'start' }]);

  // Wake on the way in; a cursed relic brings its curse and the Ward; a second relic and a second visit bring nothing.
  await enterBrinebarrow(world, ann);
  await world.advance({ ticks: 2 });
  expect(tipsOf(ann).map((e) => e.tip)).toEqual(['start', 'wake']);
  world.server.modules.use('inventory').give(idOf(ann), R('tonic_small'), 1);
  await world.advance({ ticks: 2 });
  expect(tipsOf(ann)).toHaveLength(2);
  await pickUp(world, ann, R('gull_brooch'));
  await pickUp(world, ann, R('drowned_cup'));
  await world.advance({ ticks: 2 });
  expect(tipsOf(ann).slice(2)).toEqual([{ tip: 'curse', item: R('gull_brooch') }, { tip: 'ward' }]);
  world.command('teleport ann 40 32 0 barrowtakers:downs');
  await world.advance({ seconds: 1 });
  await enterBrinebarrow(world, ann);
  await world.advance({ ticks: 2 });
  expect(tipsOf(ann)).toHaveLength(4);

  // Bob has done First Lift: nothing more.
  const before = tipsOf(bob).length;
  finishQuest(world, idOf(bob), R('q_first_lift'));
  await enterBrinebarrow(world, bob);
  await pickUp(world, bob, R('gull_brooch'));
  await world.advance({ ticks: 2 });
  expect(tipsOf(bob)).toHaveLength(before);
  expect(world.server.modules.use('tips').novice(idOf(bob))).toBe(false);
});

scenario('Old Pell points a new taker at the next step, from the calling to the two ways to be rid', async (t) => {
  const world = await t.startGame(game);
  const flags = world.server.modules.use('flags');
  const quests = world.server.modules.use('quests');
  const ann = await world.bot('ann');
  const id = idOf(ann);
  const ask = async (question: string) => {
    await walkAndTalk(world, ann, 'old_pell', PELL);
    await answer(world, ann, question);
    const text = open(world, ann)?.text ?? '';
    await ann.intent('dialogue:close', {});
    return text;
  };
  expect(await ask('Where do I start?')).toContain("The Reeve's Hall");
  expect(world.command('callings:choose ann spade').ok).toBe(true);
  expect(await ask('Where to now?')).toContain('ask him for a charter');
  quests.start(id, R('q_charter'));
  expect(await ask('Where to now?')).toContain('Three doors.');
  finishQuest(world, id, R('q_charter'));
  expect(flags.get(id, 'charter_tier')).toBe(1);
  expect(await ask('Where to now?')).toContain('Ask the Reeve for a barrow');
  expect(await ask('How do I sell to other takers?')).toContain('/curses:help');
  quests.start(id, R('q_first_lift'));
  expect(await ask('Where to now?')).toContain('Out by the east gate');
  finishQuest(world, id, R('q_first_lift'));
  expect(await ask('Where to now?')).toContain('Mother Hessel');
  quests.start(id, R('q_two_ways'));
  expect(await ask('Where to now?')).toContain('One piece to Tallow');
  finishQuest(world, id, R('q_two_ways'));
  await walkAndTalk(world, ann, 'old_pell', PELL);
  expect(open(world, ann)?.choices).not.toContain('Where to now?');
});

scenario('/curses:help explains the market commands, and /help lists it without rule numbers', async (t) => {
  const world = await t.startGame(game);
  const ann = await world.bot('ann');
  const page = await ann.command('curses:help');
  expect(page.ok).toBe(true);
  expect((await ann.command('/commissions')).output).toMatch(/^Market day 1: /);
  for (const word of ['/hawk 1 30', '/commissions', 'press T']) expect(page.output).toContain(word);
  const list = await ann.command('help');
  expect(list.output).toContain('curses:help');
  expect(list.output).not.toMatch(/\bR\d+\b/);
});

/**
 * Issue #90: a new player reaches Brinebarrow within 10 minutes. A model of a slow player, not a person: it walks every
 * step the pointers ask for, reads every page once at 130 words a minute (a page
 * seen again is only picked from), takes 3 s to pick each answer, and loses the way
 * as long again as twice each walk. A real timed playtest is still to come (#92).
 */
const PERSON = { wordsPerMinute: 130, pickSeconds: 3, walkTimes: 3 } as const;

scenario('a new taker who follows the pointers and reads everything slowly reaches Brinebarrow within 10 minutes', async (t) => {
  const world = await t.startGame(game, { seed: 3 });
  const ann = await world.bot('ann');
  const start = world.server.world.tick;
  let reading = 0;
  let rereading = 0;
  const seen = new Set<string>();
  const read = (text: string) => {
    if (seen.has(text)) {
      rereading += (text.split(/\s+/).length / PERSON.wordsPerMinute) * 60;
      return;
    }
    seen.add(text);
    reading += (text.split(/\s+/).length / PERSON.wordsPerMinute) * 60;
  };
  const page = () => {
    const d = open(world, ann);
    if (d == null) throw new Error('nobody is talking');
    read(`${d.text} ${d.choices.join(' ')}`);
  };
  const say = async (text: string) => {
    page();
    reading += PERSON.pickSeconds;
    await answer(world, ann, text);
  };
  const leave = async () => {
    page();
    reading += PERSON.pickSeconds;
    await ann.intent('dialogue:close', {});
  };
  read('Walk with WASD, the arrow keys or a click. Press E beside someone to talk. Follow the road east to the Market Cross and find Old Pell: he knows where a new taker starts.');

  // Pell, asked everything a new taker can ask.
  await walkAndTalk(world, ann, 'old_pell', PELL);
  for (const q of ['Where do I start?', 'Continue', 'What bar?', 'Continue', 'You were a taker?', 'Continue']) await say(q);
  await leave();
  // The Reeve: every calling considered, one chosen; then the charter, round the trade, and a barrow.
  await walkAndTalk(world, ann, 'reeve_hasket', REEVE);
  for (const q of ['The Spade', 'Let me think again', 'The Bell', 'Let me think again', 'The Sling', 'Yes. The Sling.', 'Continue', 'I want to be a taker']) await say(q);
  await leave();
  for (const [who, at] of [['mother_hessel', HESSEL], ['corvin_tallow', TALLOW], ['ilberd_quennell', QUENNELL]] as const) {
    await walkAndTalk(world, ann, who, at);
    await leave();
  }
  await walkAndTalk(world, ann, 'reeve_hasket', REEVE);
  for (const q of ['Continue', 'Is there a barrow for me?']) await say(q);
  await leave();
  // Out by the east gate and along the chalk road.
  for (const [to, map] of [[EAST_GATE, 'downs'], [BRINEBARROW_MOUTH, 'brinebarrow']] as const) {
    for (let i = 0; i < 5 && ann.mapId() !== R(map); i++) await ann.moveTo(to.x, to.y);
    await ann.waitFor(() => ann.mapId() === R(map), { what: map });
  }
  const walking = (world.server.world.tick - start) / world.server.world.tickRate;
  const minutes = (walking * PERSON.walkTimes + reading) / 60;
  console.log(`onboarding (#90): ${minutes.toFixed(1)} min to Brinebarrow (walking ${walking.toFixed(0)} s x ${PERSON.walkTimes}, reading and choosing ${reading.toFixed(0)} s); ${(minutes + rereading / 60).toFixed(1)} min if it reads every page again each time it comes back`);
  expect(minutes).toBeLessThanOrEqual(10);
  await world.advance({ ticks: 2 });
  expect(tipsOf(ann).map((e) => e.tip)).toEqual(['start', 'wake']);
});
