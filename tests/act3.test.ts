import { fileURLToPath } from 'node:url';
import { OpenDialogue } from '@flagstone-engine/dialogue/shared';
import type {} from '@flagstone-engine/flags/shared';
import type {} from '@flagstone-engine/inventory/shared';
import type {} from '@flagstone-engine/npc/shared';
import type {} from '@flagstone-engine/quests/shared';
import type { Bot } from '@flagstone-engine/bots';
import type { EntityId } from '@flagstone-engine/schema';
import type { MapInstance } from '@flagstone-engine/sim';
import { scenario, type TestWorld } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import type {} from '../modules/callings/shared.ts';
import { relicInfo } from '../modules/curses/relics.ts';
import { WENNA_SPOT } from '../map-scripts/long_barrow.ts';
import { HESSEL, QUENNELL, REEVE } from '../map-scripts/marrowby.ts';
import { answer, cleanse, finishQuest, talkTo } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;
const NAMES = ['name_nail_bracelet', 'name_lid_tablet', 'name_last_breath_flask', 'name_unrung_bell', 'name_burial_chain'];

/** Teleports the bot beside Wenna at the Lid (an empty Long Barrow) and talks to her. */
async function wenna(world: TestWorld, bot: Bot): Promise<void> {
  const id = bot.self().id as EntityId;
  if (bot.mapId() !== R('long_barrow')) {
    world.command(`teleport ${bot.self().name} ${WENNA_SPOT.x + 1} ${WENNA_SPOT.y} -2 barrowtakers:long_barrow`);
    await bot.waitFor(() => bot.mapId() === R('long_barrow'), { what: 'the Long Barrow' });
    await world.advance({ ticks: 2 });
  }
  const npc = world.server.modules.use('npc');
  const instance = world.server.world.instanceOf(id) as MapInstance;
  for (const e of npc.list(instance)) if (npc.npc(npc.npcOf(e) ?? '')?.faction === 'barrow') npc.despawn(e);
  const her = npc.list(instance).find((e) => npc.npcOf(e) === R('wenna'));
  if (her === undefined) throw new Error('Wenna is not at the Lid');
  expect((await bot.intent('dialogue:talk', { entity: her })).ok).toBe(true);
  await world.advance({ ticks: 1 });
}

/**
 * Act 3 from charter tier 3 to the crown made whole (docs/story.md, Act 3),
 * through the dialogues. Admin shortcuts stand in for what other scenarios
 * cover: the guardian and the runs (twinbarrow), the walk to the Lid
 * (wenna_lid), the names (cleansing, relics) and the Laying itself (laying).
 * The crown halves are cleansed for real.
 */
scenario(
  "Act 3: from tier 3, a taker opens Twinbarrow, walks to the Lid and meets Wenna, confronts the Reeve, learns Saelred's names, is there when he is laid, and makes the crown whole",
  async (t) => {
    const world = await t.startGame(game);
    const flags = world.server.modules.use('flags');
    const quests = world.server.modules.use('quests');
    const inventory = world.server.modules.use('inventory');
    const ann = await world.bot('ann');
    const id = ann.self().id as EntityId;
    const state = (q: string) => quests.state(id, R(q));
    const said = () => world.server.world.instanceOf(id)?.entities.get(id, OpenDialogue)?.text ?? '';
    const reeve = async () => talkTo(world, ann, R('reeve_hasket'), REEVE);
    const hessel = async () => talkTo(world, ann, R('mother_hessel'), HESSEL);
    const quennell = async () => talkTo(world, ann, R('ilberd_quennell'), QUENNELL);
    const close = async () => ann.intent('dialogue:close', {});

    // Where Act 2 left off.
    world.server.modules.use('callings').choose(id, 'spade');
    finishQuest(world, id, R('q_who_whispers'));
    finishQuest(world, id, R('q_hasket_ledger'));
    flags.set(id, 'charter_tier', 3); // the Reeve's dialogue sets it, not the quest
    expect(flags.get(id, 'read_ledger')).toBe(1);

    // Two Crowns, One Grave.
    await reeve();
    await answer(world, ann, 'What about Twinbarrow?');
    expect(state('q_twin_kings')).toBe('active');
    await close();
    quests.progress(id, 'kill', R('twin_guardian'));
    quests.progress(id, 'custom', 'carry_out_twinbarrow', 2);
    let groats = inventory.currency(id);
    await reeve();
    expect(state('q_twin_kings')).toBe('done');
    expect(inventory.currency(id)).toBe(groats + 300);
    await close();

    // The Long Barrow: Hessel sends the taker down; Wenna is at the Lid.
    await hessel();
    await answer(world, ann, 'Where is the knocking coming from?');
    expect(state('q_long_barrow')).toBe('active');
    await close();
    quests.progress(id, 'custom', 'reach_lid_reached');
    await wenna(world, ann);
    expect(state('q_long_barrow')).toBe('done');
    expect(said()).toContain('So the well sent you');
    await ann.intent('dialogue:choose', { choice: 0 });
    await world.advance({ ticks: 1 });
    // Five Names Under the Lid, and the Laying, from her.
    await answer(world, ann, "I'll learn his names.");
    expect(state('q_names_of_saelred')).toBe('active');
    await close();
    await wenna(world, ann);
    await answer(world, ann, "I'll help you lay him.");
    expect(state('q_the_laying')).toBe('active');
    await close();

    // The Reeve's Secret: Quennell sets it up, the Reeve answers for it.
    await quennell();
    await answer(world, ann, 'You still have the Hasket ledger in your head.');
    expect(state('q_reeves_secret')).toBe('active');
    await close();
    await reeve();
    await answer(world, ann, "About your family's ledger.");
    await answer(world, ann, 'The town should know.');
    expect(flags.get(id, 'ending_exposed')).toBe(1);
    expect(inventory.count(id, R('gravewarden_helm'))).toBe(1);
    await close();
    await quennell();
    expect(state('q_reeves_secret')).toBe('done');
    await close();

    // The names: all five, then Wenna.
    for (const f of NAMES) flags.set(id, f, 1);
    await world.advance({ ticks: 1 });
    await wenna(world, ann);
    expect(state('q_names_of_saelred')).toBe('done');
    expect(inventory.count(id, R('wax_plug'))).toBe(1);
    await close();

    // The Laying (the laying scenarios lay him for real), then Wenna.
    quests.progress(id, 'custom', 'laid_saelred');
    flags.set(id, 'laid_saelred', 1);
    await wenna(world, ann);
    expect(state('q_the_laying')).toBe('done');
    expect(said()).toContain('The knot is tied');
    await close();

    // The Crown Made Whole: both halves cleansed by her own rites, then brought to Quennell.
    await quennell();
    await answer(world, ann, 'Saelred is laid. What of his crown?');
    expect(state('q_crown_whole')).toBe('active');
    await close();
    // Twenty-eight real names: the five above and the first relics that whisper another.
    const named = [...(world.server.world.project.content.get('items')?.keys() ?? [])]
      .filter((i) => relicInfo(inventory.item(i)?.tags)?.cursed === true && relicInfo(inventory.item(i)?.tags)?.whispers !== undefined)
      .map((i) => `name_${i.split(':')[1]}`);
    for (const f of named.filter((n) => !NAMES.includes(n)).slice(0, 23)) flags.set(id, f, 1);
    flags.set(id, 'name_rank', 28);
    inventory.addCurrency(id, 1000);
    for (const half of ['crown_half_sun', 'crown_half_moon']) {
      inventory.give(id, R(half), 1);
      await cleanse(world, ann, R(half));
    }
    groats = inventory.currency(id);
    await quennell();
    expect(state('q_crown_whole')).toBe('done');
    expect(said()).toContain('whole, clean and in a case');
    expect(inventory.currency(id)).toBe(groats + 1000);
    expect(inventory.count(id, R('crown_half_sun_clean')) + inventory.count(id, R('crown_half_moon_clean'))).toBe(0);
    expect(flags.get(id, 'crown_whole')).toBe(1);
  },
  120_000,
);

scenario("the Reeve's Secret ends one way for each taker: exposing sets only ending_exposed, keeping silent only ending_silent, and the Reeve does not ask twice", async (t) => {
  const world = await t.startGame(game);
  const flags = world.server.modules.use('flags');
  const quests = world.server.modules.use('quests');
  const inventory = world.server.modules.use('inventory');
  const [ann, bob] = await world.bots('ann', 'bob');
  if (ann === undefined || bob === undefined) throw new Error('no bots');
  const choices = (b: Bot) => world.server.world.instanceOf(b.self().id as EntityId)?.entities.get(b.self().id as EntityId, OpenDialogue)?.choices ?? [];
  for (const [bot, pick] of [[ann, 'The town should know.'], [bob, 'Keep your secret.']] as const) {
    const id = bot.self().id as EntityId;
    world.server.modules.use('callings').choose(id, 'spade');
    finishQuest(world, id, R('q_long_barrow'));
    flags.set(id, 'read_ledger', 1);
    expect(quests.start(id, R('q_reeves_secret')).ok).toBe(true);
    const groats = inventory.currency(id);
    await talkTo(world, bot, R('reeve_hasket'), REEVE);
    await answer(world, bot, "About your family's ledger.");
    await answer(world, bot, pick);
    await bot.intent('dialogue:close', {});
    await talkTo(world, bot, R('reeve_hasket'), REEVE);
    expect(choices(bot)).not.toContain("About your family's ledger.");
    await bot.intent('dialogue:close', {});
    await talkTo(world, bot, R('ilberd_quennell'), QUENNELL);
    expect(quests.state(id, R('q_reeves_secret'))).toBe('done');
    await bot.intent('dialogue:close', {});
    expect(inventory.currency(id) - groats).toBe(bot === ann ? 0 : 500);
    expect(inventory.count(id, R('gravewarden_helm'))).toBe(bot === ann ? 1 : 0);
  }
  const a = ann.self().id as EntityId;
  const b = bob.self().id as EntityId;
  expect([flags.get(a, 'ending_exposed'), flags.get(a, 'ending_silent')]).toEqual([1, 0]);
  expect([flags.get(b, 'ending_exposed'), flags.get(b, 'ending_silent')]).toEqual([0, 1]);
});
