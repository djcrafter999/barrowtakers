import { capture } from '@flagstone-engine/cli';

/** The Laying (R46): Saelred rises at Wrath, is beaten down to kneel at the Lid, and a taker who knows his five names lays him. */
export const laying = capture(async (c) => {
  await c.admin('flags:set capture charter_tier 3');
  for (const f of ['name_nail_bracelet', 'name_lid_tablet', 'name_last_breath_flask', 'name_unrung_bell', 'name_burial_chain'])
    await c.admin(`flags:set capture ${f} 1`);
  await c.admin('stats:xp capture 1000000');
  await c.admin('teleport capture 13 31 -2 barrowtakers:long_barrow');
  await c.wait(1500);
  c.record();
  await c.admin('barrows:wake capture 100');
  await c.wait(4000);
  await c.shot('saelred', { clip: 'page' });
  await c.admin('barrows:kneel capture');
  await c.wait(1500);
  await c.shot('saelred-kneels', { clip: 'page' });
  await c.player.walkTo(14, 29);
  await c.wait(600);
  await c.player.press('KeyE');
  await c.waitFor(async () => (await c.player.panel('dialogue:window')) !== null, { message: 'The Lid did not answer' });
  await c.wait(1200);
  await c.shot('lid-names', { clip: 'page' });
  // A capture cannot click a dialogue answer: the first answer is spoken by admin, as the dialogue would.
  await c.player.press('Escape');
  await c.admin('barrows:lay capture');
  await c.wait(2500);
  await c.shot('laid', { clip: 'page' });
  await c.stop('laying');
});
