// ENGINE-GAP: https://github.com/djcrafter999/flagstone-engine/issues/10. Remove when the engine can hover an element in a capture script.
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const path = require('path');
// Tooltip and cleansing-panel screenshots (#81): run `npx flagstone dev --port 3999` first, then
// `node tools/shoot-tooltips.cjs <out dir>`. Hovers bag slots, which a `flagstone capture` script cannot do.
const GAME = path.join(__dirname, '..');
const OUT = process.argv[2] ?? path.join(GAME, 'data', 'captures');
const adm = (l) => execSync(`npx flagstone admin ${l}`, { cwd: GAME }).toString();
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  await p.goto('http://127.0.0.1:3999/?name=tipper');
  await p.waitForSelector('#app[data-state="playing"]', { timeout: 30000 });
  console.log(adm('teleport tipper 15 43 0 barrowtakers:marrowby'));
  await p.waitForTimeout(1500);
  for (const i of ['reed_circlet', 'crown_half_moon', 'hrothmund_helm', 'gull_brooch_clean', 'whalebone_comb', 'drowned_cup', 'brine_torc']) adm(`inventory:give tipper barrowtakers:${i} 1`);
  await p.waitForTimeout(1500);
  await p.keyboard.press('KeyI');
  await p.waitForTimeout(800);
  for (const [item, out] of [['brine_torc', 'm6-tip-cursed'], ['crown_half_moon', 'm6-tip-crown'], ['gull_brooch_clean', 'm6-tip-clean']]) {
    await p.hover(`[data-item="barrowtakers:${item}"]`);
    await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(OUT, `${out}.png`) });
  }
  adm('curses:cleansing tipper');
  await p.waitForTimeout(800);
  await p.mouse.move(10, 520);
  await p.screenshot({ path: path.join(OUT, 'm6-cleansing.png') });
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
