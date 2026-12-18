import { fileURLToPath } from 'node:url';
import type {} from '@flagstone-engine/flags/shared';
import type {} from '@flagstone-engine/quests/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { MOUTHS } from '../map-scripts/downs.ts';
import { HESSEL, QUENNELL, REEVE, TALLOW } from '../map-scripts/marrowby.ts';
import { BOWER_DOOR } from '../map-scripts/reedbarrow.ts';
import type {} from '../modules/curses/shared.ts';
import { answer, cleanse, talkTo } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

/**
 * Act 1 from a fresh taker to charter tier 2 (docs/story.md, Act 1), through the
 * dialogues. Shortcuts stand in for the fights and the barrow runs that other
 * scenarios cover (carrying relics out, selling to the fence, killing the
 * Claimant); the rites, the names and the Bower's door are done for real.
 */
scenario(
  "Act 1: a fresh taker earns a charter, lifts, meets the Claimant, learns five names and finds the Reed Queen's Bower, and the Reeve extends the charter to tier 2",
  async (t) => {
    const world = await t.startGame(game);
    const flags = world.server.modules.use('flags');
    const quests = world.server.modules.use('quests');
    const inventory = world.server.modules.use('inventory');
    const stats = world.server.modules.use('stats');
    const curses = world.server.modules.use('curses');
    const ann = await world.bot('ann');
    const id = ann.self().id as EntityId;
    const state = (q: string) => quests.state(id, R(q));
    const reeve = async () => talkTo(world, ann, R('reeve_hasket'), REEVE);
    const hessel = async () => talkTo(world, ann, R('mother_hessel'), HESSEL);
    const close = async () => ann.intent('dialogue:close', {});

    // The calling and the charter.
    await reeve();
    await answer(world, ann, 'The Sling');
    await answer(world, ann, 'Yes. The Sling.');
    await answer(world, ann, 'Continue');
    await answer(world, ann, 'I want to be a taker');
    for (const [who, at] of [['mother_hessel', HESSEL], ['corvin_tallow', TALLOW], ['ilberd_quennell', QUENNELL]] as const) {
      await talkTo(world, ann, R(who), at);
      await close();
    }
    await reeve();
    expect(flags.get(id, 'charter_tier')).toBe(1);
    await close();

    // First Lift (the run itself is m1.test's).
    await reeve();
    await answer(world, ann, 'Is there a barrow for me?');
    quests.progress(id, 'custom', 'carry_out_brinebarrow', 3);
    await reeve();
    expect(state('q_first_lift')).toBe('done');
    await close();

    // Two Ways (each way is tested on its own in fences and cleansing).
    await hessel();
    await answer(world, ann, 'Is there anything you need?');
    quests.progress(id, 'custom', 'sold_to_fence');
    quests.progress(id, 'custom', 'cleansed');
    await hessel();
    expect(state('q_two_ways')).toBe('done');
    await close();

    // What Comes for the Greedy: Hessel won't run the test with nothing cursed on you.
    await hessel();
    await answer(world, ann, 'You said the greedy');
    await expect(answer(world, ann, "I'm carrying something")).rejects.toThrow();
    await answer(world, ann, "I'll come back with something cursed.");
    inventory.give(id, R('gull_brooch'), 1);
    await hessel();
    await answer(world, ann, 'You said the greedy');
    await answer(world, ann, "I'm carrying something. Do it.");
    expect(state('q_the_claim')).toBe('active');
    await world.advance({ seconds: 2 });
    const claimant = curses.claimant(id);
    if (claimant === undefined) throw new Error('no Claimant came');
    stats.set(claimant, 'health', 0); // the fight is claimant.test's
    await world.advance({ ticks: 2 });
    await hessel();
    expect(state('q_the_claim')).toBe('done');
    expect(inventory.count(id, R('grave_salt'))).toBe(2);
    await close();

    // Three Names of Salt: three Brinebarrow relics put down at the Saltwell.
    await hessel();
    await answer(world, ann, 'Whose names are these?');
    await close();
    inventory.addCurrency(id, 200);
    for (const r of ['whalebone_comb', 'drowned_cup']) inventory.give(id, R(r), 1);
    for (const r of ['gull_brooch', 'whalebone_comb', 'drowned_cup']) await cleanse(world, ann, R(r));
    expect(flags.get(id, 'names_hrothmund')).toBe(3);
    expect(ann.heard().some((l) => l.text === "You have learned one of Hrothmund's names (3 of 5).")).toBe(true);
    await hessel();
    expect(state('q_salt_names')).toBe('done');
    expect(inventory.count(id, R('salt_knot'))).toBe(1);
    await close();

    // The Reed Queen's Bower: in by the causeway, down to the Bower's door.
    await reeve();
    await answer(world, ann, 'Is there another barrow for me?');
    await close();
    const mouth = MOUTHS.reedbarrow;
    world.command(`teleport ann ${mouth.x} ${mouth.y - 1} 0 barrowtakers:downs`);
    await ann.waitFor(() => ann.mapId() === R('downs'), { what: 'the Downs' });
    await world.advance({ ticks: 2 });
    await ann.intent('core:moveTo', { x: mouth.x, y: mouth.y, floor: 0 });
    await ann.waitFor(() => ann.mapId() === R('reedbarrow'), { what: 'Reedbarrow', timeoutTicks: 60 });
    const npc = world.server.modules.use('npc');
    const barrow = world.server.world.instanceOf(id);
    if (barrow === undefined) throw new Error('nowhere');
    for (const e of npc.list(barrow)) if (npc.npc(npc.npcOf(e) ?? '')?.faction === 'barrow') npc.despawn(e);
    const moved = world.command(`teleport ann ${BOWER_DOOR.x} ${BOWER_DOOR.y - 2} -1 barrowtakers:reedbarrow`);
    expect(moved).toMatchObject({ ok: true });
    await world.advance({ ticks: 2 });
    expect(await ann.moveTo(BOWER_DOOR.x, BOWER_DOOR.y + 1, BOWER_DOOR.floor)).toEqual({ ok: true });
    expect(ann.heard().some((l) => l.text === 'You stand before a king.')).toBe(true);
    quests.progress(id, 'custom', 'carry_out_reedbarrow', 3); // the run is summary.test's
    await reeve();
    expect(state('q_reed_queen')).toBe('done');
    await close();

    // The Downs Remember: two more names, from Reedbarrow's relics, make five.
    await reeve();
    await answer(world, ann, 'How do I go deeper?');
    await close();
    for (const r of ['reed_circlet', 'otter_pin']) {
      inventory.give(id, R(r), 1);
      await cleanse(world, ann, R(r));
    }
    expect(flags.get(id, 'name_rank')).toBe(5);
    await reeve();
    expect(state('q_downs_remember')).toBe('done');
    expect(flags.get(id, 'charter_tier')).toBe(2);
  },
  120_000,
);
