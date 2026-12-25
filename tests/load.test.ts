import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { BARROWS, playAll, prepare, TAKERS } from './load.ts';

const GAME = new URL('..', import.meta.url).pathname;
/**
 * The load test itself is 30 simulated minutes, run alone: `LOAD_MINUTES=30 npx flagstone test load.test`
 * (about six minutes). In the suite it plays the first ten and leaves tick times out of it, since they
 * depend on what else the machine is doing; NPCs and errors do not.
 */
const MINUTES = Number(process.env.LOAD_MINUTES ?? 10);

scenario(`60 takers in 15 parties play every barrow for ${MINUTES} minutes: NPCs, errors and ticks (#88)`, async (t) => {
  const log: string[] = [];
  const world = await t.startGame(GAME, { seed: 88, log: (line) => log.push(line) });
  const bots = [];
  for (const name of TAKERS) bots.push(await world.bot(name, { history: 200 }));
  const host = { bots, clock: { nextTick: () => world.nextTick() }, command: (line: string) => world.command(line) };
  await prepare(host);
  log.length = 0;

  const npc = world.server.modules.use('npc');
  const minutes: { p50: number; p99: number; max: number; npcs: number; instances: number }[] = [];
  const opened = new Set<string>();
  let most = 0;
  let over = false;
  const watch = (async () => {
    const from = world.tick;
    while (!over) {
      await world.nextTick();
      if ((world.tick - from) % 20 !== 0) continue;
      const instances = world.server.world.instances.list();
      for (const i of instances) opened.add(i.mapId);
      const npcs = instances.reduce((n, i) => n + npc.list(i).filter((e) => npc.state(e) !== 'dead').length, 0);
      most = Math.max(most, npcs);
      // The server keeps its last 1,200 tick times: one minute.
      if ((world.tick - from) % 1200 === 0) {
        const { p50, p99, max } = world.server.tickStats();
        minutes.push({ p50, p99, max, npcs, instances: instances.length });
      }
    }
  })();
  const played = await playAll(host, MINUTES * 60);
  over = true;
  await watch;

  const worst = Math.max(...minutes.map((m) => m.p99));
  console.log(`load (#88): worst minute's tick p99 ${worst} ms, most NPCs ${most}\n${minutes.map((m, i) => `${i + 1}: ${JSON.stringify(m)}`).join('\n')}\n${JSON.stringify({ ...played, log: log.length })}`);
  expect(played.errors).toEqual([]);
  expect(bots.filter((b) => b.closedReason !== null).map((b) => `${b.name}: ${b.closedReason}`)).toEqual([]);
  expect(log.filter((l) => /fail|error|no room|has room/i.test(l))).toEqual([]);
  expect(most).toBeLessThan(1000);
  expect([...opened].sort()).toEqual(expect.arrayContaining(BARROWS.map((b) => `barrowtakers:${b}`)));
  if (MINUTES < 30) return;
  expect(worst).toBeLessThan(50);
  for (const b of BARROWS) expect(played.runs[b], b).toBeGreaterThan(0);
}, 1_800_000);
