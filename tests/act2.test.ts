import { fileURLToPath } from 'node:url';
import { OpenDialogue } from '@flagstone-engine/dialogue/shared';
import type {} from '@flagstone-engine/flags/shared';
import type {} from '@flagstone-engine/inventory/shared';
import type {} from '@flagstone-engine/npc/shared';
import type {} from '@flagstone-engine/quests/shared';
import type { EntityId } from '@flagstone-engine/schema';
import type { MapInstance } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import type {} from '../modules/callings/shared.ts';
import { SHRINE, WENNA_SPOT } from '../map-scripts/ashbarrow.ts';
import { HESSEL, QUENNELL, REEVE } from '../map-scripts/marrowby.ts';
import { answer, finishQuest, talkTo } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

/**
 * Act 2 from charter tier 2 to tier 3 (docs/story.md, Act 2), through the
 * dialogues. Admin shortcuts stand in for what other scenarios cover: the
 * kills and runs (houndbarrow, summary), the names (cleansing, act1), the
 * comb and the ledger (questdrop). Wenna's shrine is walked for real.
 */
scenario(
  "Act 2: from tier 2, a taker clears the kennels, learns the second rite, meets Wenna, returns her comb, reads the ledger, hears Saelred's name, and the Reeve extends the charter to tier 3",
  async (t) => {
    const world = await t.startGame(game);
    const flags = world.server.modules.use('flags');
    const quests = world.server.modules.use('quests');
    const inventory = world.server.modules.use('inventory');
    const npc = world.server.modules.use('npc');
    const ann = await world.bot('ann');
    const id = ann.self().id as EntityId;
    const state = (q: string) => quests.state(id, R(q));
    const said = () => world.server.world.instanceOf(id)?.entities.get(id, OpenDialogue)?.text ?? '';
    const reeve = async () => talkTo(world, ann, R('reeve_hasket'), REEVE);
    const hessel = async () => talkTo(world, ann, R('mother_hessel'), HESSEL);
    const close = async () => ann.intent('dialogue:close', {});

    // Where Act 1 left off.
    world.server.modules.use('callings').choose(id, 'spade');
    flags.set(id, 'charter_tier', 2);
    flags.set(id, 'name_rank', 5);
    finishQuest(world, id, R('q_downs_remember'));
    world.command('stats:xp ann 20000');

    // The Hound-Lord's Kennels.
    await reeve();
    await answer(world, ann, 'What about Houndbarrow?');
    expect(state('q_hound_lord')).toBe('active');
    await close();
    quests.progress(id, 'kill', R('kennel_guardian'));
    quests.progress(id, 'custom', 'carry_out_houndbarrow', 2);
    const groats = inventory.currency(id);
    await reeve();
    expect(state('q_hound_lord')).toBe('done');
    expect(inventory.currency(id)).toBe(groats + 150);
    await close();

    // The Second Rite: eight names, then Hessel.
    await hessel();
    await answer(world, ann, 'The deeper pieces want a stronger rite.');
    await close();
    flags.set(id, 'name_rank', 8);
    await world.advance({ ticks: 1 });
    await hessel();
    expect(state('q_rank_eight')).toBe('done');
    expect(said()).toContain('second rite');
    expect(inventory.count(id, R('iron_nail'))).toBe(1);
    await close();

    // Ash and Oath: Hessel sends the taker to the shrine; Wenna is there.
    await hessel();
    await answer(world, ann, 'Have you heard of a shrine in Ashbarrow?');
    await close();
    world.command(`teleport ann ${SHRINE.x + 6} ${SHRINE.y} -1 barrowtakers:ashbarrow`);
    await ann.waitFor(() => ann.mapId() === R('ashbarrow'), { what: 'Ashbarrow' });
    await world.advance({ ticks: 2 });
    const ash = world.server.world.instanceOf(id) as MapInstance;
    for (const e of npc.list(ash)) if (npc.npc(npc.npcOf(e) ?? '')?.faction === 'barrow') npc.despawn(e);
    expect(await ann.moveTo(SHRINE.x, SHRINE.y, -1)).toEqual({ ok: true });
    await world.advance({ ticks: 2 });
    const wenna = npc.list(ash).find((e) => npc.npcOf(e) === R('wenna'));
    if (wenna === undefined) throw new Error('Wenna did not appear');
    expect(await ann.moveTo(WENNA_SPOT.x, WENNA_SPOT.y + 1, -1)).toEqual({ ok: true });
    expect((await ann.intent('dialogue:talk', { entity: wenna })).ok).toBe(true);
    await world.advance({ ticks: 1 });
    expect(said()).toContain('I am Wenna');
    expect(state('q_ash_and_oath')).toBe('done');
    expect(flags.get(id, 'met_wenna')).toBe(1);

    // Wenna's Comb: asked for here, laid on Hessel's altar.
    await answer(world, ann, 'Continue');
    await answer(world, ann, "I'll find your comb.");
    expect(state('q_wennas_comb')).toBe('active');
    await close();
    inventory.give(id, R('wenna_comb'), 1); // from Eadric's cist: questdrop.test
    await world.advance({ ticks: 1 });
    await hessel();
    expect(state('q_wennas_comb')).toBe('done');
    expect(inventory.count(id, R('wenna_comb'))).toBe(0);
    expect(inventory.count(id, R('rowan_tooth'))).toBe(1);
    await close();

    // The Hasket Ledger (the seal and the drop: questdrop.test).
    await talkTo(world, ann, R('ilberd_quennell'), QUENNELL);
    await answer(world, ann, 'You look like a man with a suspicion.');
    expect(state('q_hasket_ledger')).toBe('active');
    await close();
    inventory.give(id, R('hasket_ledger'), 1);
    await world.advance({ ticks: 1 });
    await talkTo(world, ann, R('ilberd_quennell'), QUENNELL);
    expect(state('q_hasket_ledger')).toBe('done');
    await close();

    // Who Whispers Through the Curses: twelve names, Hessel names him, the Reeve owns it.
    await hessel();
    await answer(world, ann, 'Who is calling the names?');
    await close();
    flags.set(id, 'name_rank', 12);
    await world.advance({ ticks: 1 });
    await hessel();
    expect(said()).toContain('Saelred');
    await close();
    await reeve();
    expect(state('q_who_whispers')).toBe('done');
    expect(said()).toContain('tier three');
    expect(flags.get(id, 'charter_tier')).toBe(3);
  },
  120_000,
);
