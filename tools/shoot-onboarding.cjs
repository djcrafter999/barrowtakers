// ENGINE-GAP: https://github.com/djcrafter999/flagstone-engine/issues/10. Remove when the engine can click a page element in a capture script.
// What a new player sees (#90): run `npx flagstone dev --port 3999` first, then `node tools/shoot-onboarding.cjs <out dir>`.
// It presses the tips' Got it button, which a `flagstone capture` script cannot do, and fails if a tip does not come or go.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const path = require('path');
const GAME = path.join(__dirname, '..');
const OUT = process.argv[2] ?? path.join(GAME, 'data', 'captures');
const WHO = process.argv[3] ?? 'newcomer';
const adm = (l) => execFileSync('npx', ['flagstone', 'admin', ...l.split(' ')], { cwd: GAME }).toString();
(async () => {
  const b = await chromium.launch(process.env.PLAYWRIGHT_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH } : {});
  const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 2 });
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e)));
  const tip = (id) => p.waitForSelector(`[data-widget="tip"][data-tip="${id}"]:not([hidden])`, { timeout: 8000 });
  const gone = () => p.waitForFunction(() => document.querySelector('[data-widget="tip"]').hidden, null, { timeout: 8000 });
  const shot = (name) => p.screenshot({ path: path.join(OUT, `${name}.png`) });
  const answer = async (text) => {
    await p.click(`[data-panel="dialogue:window"] button:has-text("${text}")`);
    await p.waitForTimeout(500);
  };
  /** Stands beside Old Pell (he wanders two tiles) and talks. */
  const pell = async () => {
    for (let i = 0; i < 20; i++) {
      adm(`teleport ${WHO} ${26 + (i % 3)} ${30 + (i % 2)} 0 barrowtakers:marrowby`);
      await p.waitForTimeout(500);
      await p.keyboard.press('KeyE');
      await p.waitForTimeout(500);
      if (await p.isVisible('[data-panel="dialogue:window"]')) return;
    }
    throw new Error('Old Pell did not talk');
  };

  await p.goto(`http://127.0.0.1:3999/?name=${WHO}`);
  await p.waitForSelector('#app[data-state="playing"]', { timeout: 30000 });
  await tip('start');
  await p.waitForTimeout(800);
  await shot('onboarding-welcome');
  await pell();
  await gone(); // the welcome goes at the first talk
  await answer('Where do I start?');
  await shot('onboarding-pell');
  await p.keyboard.press('Escape');

  adm(`callings:choose ${WHO} sling`);
  adm(`quests:start ${WHO} barrowtakers:q_charter`);
  await pell();
  await answer('Where to now?');
  await shot('onboarding-pell-next');
  await p.keyboard.press('Escape');

  adm(`flags:set ${WHO} charter_tier 1`);
  adm(`teleport ${WHO} 24 30 0 barrowtakers:brinebarrow`);
  await tip('wake');
  await p.waitForTimeout(800);
  await shot('onboarding-wake');
  await p.click('[data-widget="tip"] button');
  await gone();
  adm(`inventory:give ${WHO} barrowtakers:gull_brooch 1`);
  await tip('curse');
  await p.waitForTimeout(800);
  await shot('onboarding-curse');
  await p.click('[data-widget="tip"] button');
  await tip('ward');
  await p.waitForTimeout(300);
  await shot('onboarding-ward');
  await p.click('[data-widget="tip"] button');
  await gone();

  adm(`teleport ${WHO} 30 27 0 barrowtakers:marrowby`);
  await p.waitForTimeout(1000);
  await p.keyboard.press('Enter');
  await p.keyboard.type('/curses:help');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(800);
  await shot('onboarding-help');
  await b.close();
  if (errors.length > 0) throw new Error(errors.join('\n'));
})().catch((e) => { console.error(e); process.exit(1); });
