import { fileURLToPath } from 'node:url';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { CarriedOut } from '../modules/barrows/shared.ts';
import { enterBrinebarrow, party, pickUp } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

scenario('a run ends when its last taker is out by the mouth: each taker gets one summary, and carried_out fires per taker (R39)', async (t) => {
  const world = await t.startGame(game);
  const [ann, bob] = await world.bots('ann', 'bob');
  await party(world, ann, bob);
  await enterBrinebarrow(world, ann);
  await enterBrinebarrow(world, bob);
  const carried: { player: number; relics: number; items: readonly string[] }[] = [];
  const downs = world.server.world.instances.list().filter((i) => i.mapId === R('downs'));
  for (const d of downs) d.events.on(CarriedOut, (e) => carried.push(e));
  await pickUp(world, ann, R('gull_brooch'));
  await pickUp(world, ann, R('brine_torc'));
  await pickUp(world, bob, R('drowned_cup'));

  const summaries = (bot: typeof ann) => bot.heard().filter((l) => l.text.startsWith('Run summary, Brinebarrow:')).length;

  // Ann leaves first: no summary yet, Bob is still inside.
  await ann.intent('core:moveTo', { x: 24, y: 38, floor: 0 }); // the mouth portal stops the walk
  await ann.waitFor(() => ann.mapId() === R('downs'), { what: 'the Downs' });
  await world.advance({ seconds: 1 });
  expect(summaries(ann)).toBe(0);
  expect(carried).toHaveLength(1);
  expect(carried[0]).toMatchObject({ player: ann.self().id, relics: 2 });

  // Bob leaves: the run is over, both get exactly one summary naming both.
  await bob.intent('core:moveTo', { x: 24, y: 38, floor: 0 }); // the mouth portal stops the walk
  await bob.waitFor(() => bob.mapId() === R('downs'), { what: 'the Downs' });
  await world.advance({ seconds: 2 });
  expect(carried).toHaveLength(2);
  expect(carried[1]).toMatchObject({ player: bob.self().id, relics: 1, items: [R('drowned_cup')] });
  for (const bot of [ann, bob]) {
    expect(summaries(bot)).toBe(1);
    const text = bot.heard().map((l) => l.text);
    const head = text.find((l) => l.startsWith('Run summary'));
    expect(head).toMatch(/^Run summary, Brinebarrow: \d+:\d\d long, highest Wake \d+\.$/);
    expect(text.some((l) => l.startsWith('  ann: ') && l.includes('groats)'))).toBe(true);
    expect(text.some((l) => l.startsWith('  bob: ') && l.includes('groats)'))).toBe(true);
    expect(text.some((l) => /^ {2}Carried out: \d+ groats in relics\.$/.test(l))).toBe(true);
  }
});

scenario('a taker who died carries nothing out and a run with nothing carried sends no summary (R39)', async (t) => {
  const world = await t.startGame(game);
  const ann = await world.bot('ann');
  await enterBrinebarrow(world, ann);
  await pickUp(world, ann, R('gull_brooch'));
  world.command('stats:set ann health 0');
  await ann.waitFor(() => ann.mapId() === R('marrowby'), { what: 'the Lychgate', timeoutTicks: 200 });
  await world.advance({ seconds: 2 });
  expect(ann.heard().some((l) => l.text.startsWith('Run summary'))).toBe(false);
});
