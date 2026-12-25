import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { CursesConfigSchema } from '../modules/curses/shared.ts';
import { relicInfo } from '../modules/curses/relics.ts';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
type Item = { id: string; value?: number; tags?: string[] };
type Shop = { stock: { item: string; price?: number }[]; sellRate?: number };

const items = new Map(
  readdirSync(new URL('../content/items', import.meta.url))
    .flatMap((f) => JSON.parse(read(`content/items/${f}`)) as Item[])
    .map((i) => [i.id, i]),
);
const shop = (name: string) => JSON.parse(read(`content/shops/shop_${name}.json`)) as Shop;
const prices = (name: string) => new Map(shop(name).stock.map((s) => [s.item.split(':')[1] as string, s.price ?? items.get(s.item.split(':')[1] as string)?.value ?? 0]));
const design = read('docs/design.md');
const range = (xs: number[]) => (Math.min(...xs) === Math.max(...xs) ? `${xs[0]}` : `${Math.min(...xs)}-${Math.max(...xs)}`);
const pct = (x: number) => `${Math.round(x * 100)}%`;

// Issue #86: the numbers design.md (Progression and economy) gives are the game's own.
test("design.md's relic table is the game's: values, cleanse ranks, Tallow's rate, Hessel's fee and what is left (#86)", () => {
  const { cleanseFee, commissionBonus } = CursesConfigSchema.parse({});
  // The game runs on the module's defaults; a config of its own here would make them the wrong numbers to check.
  expect(read('flagstone.config.ts')).toContain('[curses, {}]');
  const fence = pct(shop('tallow').sellRate ?? 0);
  const net = (shop('quennell').sellRate ?? 0) - cleanseFee;
  const cursed = [...items.values()].filter((i) => i.tags?.includes('cursed') === true);
  const kind = (i: Item) => (i.tags?.includes('crown') === true ? 'Crown half' : i.tags?.includes('regalia') === true ? 'Regalia' : `${relicInfo(i.tags)?.weight}`);
  for (const tier of ['1', '2', '3', 'Regalia', 'Crown half']) {
    const of = cursed.filter((i) => kind(i) === tier);
    const infos = of.map((i) => relicInfo(i.tags));
    const row = [
      tier,
      range(infos.map((i) => i?.weight ?? 0)),
      range(of.map((i) => i.value ?? 0)),
      range(infos.map((i) => i?.rank ?? 0)),
      infos.every((i) => i?.grasping === true) ? 'never (grasping)' : fence,
      pct(cleanseFee),
      pct(net),
      pct(net + commissionBonus),
    ];
    expect(design).toContain(`| ${row.join(' | ')} |`);
  }
});

test("design.md's sinks are the shops' prices (#86)", () => {
  const [gessop, hessel, cray] = [prices('gessop'), prices('hessel'), prices('cray')];
  const charms = [...gessop].filter(([i]) => i !== 'grave_salt').map(([, p]) => p);
  const gear = (from: number, to: number) => range([...cray.values()].filter((p) => p >= from && p < to));
  const text = design.replace(/\s+/g, ' ');
  expect(text).toContain(`charms (${range(charms)}), grave-salt (${gessop.get('grave_salt')}), tonics (${hessel.get('tonic_small')} and ${hessel.get('tonic_large')}), focus draughts (${hessel.get('focus_draught')})`);
  expect(text).toContain(`gear (caps and boots ${gear(0, 100)}, the coat and tier 2 ${gear(100, 300)}, tier 3 ${gear(300, 1000)})`);
});
