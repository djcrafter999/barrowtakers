import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type {} from '@flagstone-engine/inventory/shared';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import type {} from '../modules/barrows/shared.ts';

const game = fileURLToPath(new URL('..', import.meta.url));

type Table = { rolls?: number; entries?: { item: string; weight?: number; count?: number }[]; always?: { item: string; chance?: number; count?: number }[]; currency?: { min: number; max: number } };

/**
 * Issue #72: are Wrath runs worth doing next to a Risen run of the same
 * tier 3 barrow? A model of one party run, from the game's own numbers:
 * loot tables and item values (content), Wake and rising rules (the barrows
 * config, R32-R35) and the Laying's fight time (tests/laying-balance: a
 * five-taker party lays Saelred in about 110 s). Its assumptions:
 * - The party opens all 12 cists and breaks the 4 seal-stones over its
 *   first 4 minutes inside, walking 60 s in from the Downs and 60 s out.
 * - It kills every wight that rises (R34) and the guardian at Risen (30 s).
 * - A Risen run turns for the mouth at Wake 75. A Wrath run stays to 100,
 *   fights the king for 110 s (the twins taken as long as Saelred) while the
 *   earthfall seals the way, then walks out at Waking.
 * - Relics, regalia and crown halves count at 60% of value (cleansed, R26),
 *   gear at Cray's 50%, groats in full, tonics as nothing.
 */
scenario('Wrath runs earn within 20% of a Risen run per hour in both tier 3 barrows (#72)', async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const config = world.server.modules.use('barrows').config;
  const table = (id: string) => JSON.parse(readFileSync(new URL(`../content/loot_tables/${id}.json`, import.meta.url), 'utf8')) as Table;
  const worth = (item: string) => {
    const def = inventory.item(item);
    if (def === undefined) throw new Error(`no ${item}`);
    if (def.tags.includes('relic')) return 0.6 * def.value;
    if (def.tags.includes('weapon') || def.tags.includes('armour')) return 0.5 * def.value;
    return 0;
  };
  /** A loot table's expected groats. */
  const ev = (...ids: string[]) =>
    ids.reduce((sum, id) => {
      const tb = table(id);
      const all = tb.entries ?? [];
      const weights = all.reduce((w, e) => w + (e.weight ?? 1), 0);
      let v = all.reduce((s, e) => s + ((tb.rolls ?? 1) * (e.weight ?? 1) * worth(e.item) * (e.count ?? 1)) / weights, 0);
      v += (tb.always ?? []).reduce((s, e) => s + (e.chance ?? 1) * worth(e.item) * (e.count ?? 1), 0);
      return sum + v + (tb.currency === undefined ? 0 : (tb.currency.min + tb.currency.max) / 2);
    }, 0);

  const stage = (wake: number) => (wake < 25 ? 0 : wake < 50 ? 1 : wake < 75 ? 2 : wake < 100 ? 3 : 4);
  const risingPerSecond = (s: number) => (config.rising[s]?.graves ?? 0) / ((config.rising[s]?.everyMs ?? 1e9) / 1000);
  const WALK = 60;
  const CLEAR = 240;
  const GUARDIAN = 30;
  const model = (b: { cist: string; dead: string; guardian: string; king: string[] }, until: 75 | 100, fight: number) => {
    const lifted = 12 * config.wakePerRelic + 4 * config.wakePerSeal;
    let wake = 0;
    let s = 0;
    let risen = 0;
    while (wake < until) {
      s++;
      wake = Math.min(100, s / (config.wakeEveryMs / 1000) + lifted * Math.min(1, s / CLEAR));
      risen += risingPerSecond(stage(wake));
    }
    // Risen: the guardian, then out (still Risen). Wrath: the king, then out at Waking (Wake 60).
    const after = until === 75 ? GUARDIAN + WALK : fight + WALK;
    risen += until === 75 ? risingPerSecond(3) * after : risingPerSecond(4) * fight + risingPerSecond(2) * WALK;
    const groats = 12 * ev(b.cist) + risen * ev(b.dead) + ev(b.guardian) + (until === 100 ? ev(...b.king) : 0);
    const seconds = WALK + s + after;
    return { groats: Math.round(groats), minutes: +(seconds / 60).toFixed(1), perHour: Math.round((groats / seconds) * 3600), wights: Math.round(risen) };
  };
  // Loot tables by file name (content/loot_tables/<name>.json).
  const bare = (id: string) => id.replace('barrowtakers:', '');
  const BARROWS = {
    long_barrow: { cist: 'loot_cist_long', dead: 'loot_dead_long', guardian: 'loot_guardian_long', king: config.laying.loot.map(bare) },
    twinbarrow: { cist: 'loot_cist_twin', dead: 'loot_dead_t3', guardian: 'loot_guardian_t3', king: ['loot_twins'] },
  };
  const report: string[] = ['barrow       run    groats  minutes  wights  groats/hour  wrath/risen'];
  for (const [name, b] of Object.entries(BARROWS)) {
    const risen = model(b, 75, 110);
    const wrath = model(b, 100, 110);
    const ratio = wrath.perHour / risen.perHour;
    for (const [run, r] of [['Risen', risen], ['Wrath', wrath]] as const)
      report.push(`${name.padEnd(12)} ${run.padEnd(6)} ${String(r.groats).padStart(6)}  ${String(r.minutes).padStart(7)}  ${String(r.wights).padStart(6)}  ${String(r.perHour).padStart(11)}  ${run === 'Wrath' ? ratio.toFixed(2) : ''}`);
    // How much the king fight may drag before Wrath stops paying: still within 20% at twice as long?
    const slow = model(b, 100, 220).perHour / risen.perHour;
    report.push(`${name.padEnd(12)} Wrath with a 220 s king fight: ${slow.toFixed(2)} of Risen`);
    expect([name, ratio >= 0.8 && ratio <= 1.2]).toEqual([name, true]);
  }
  console.log(`wrath income (#72), one party run:\n${report.join('\n')}`);
});
