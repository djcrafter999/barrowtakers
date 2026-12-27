import type {} from '@flagstone-engine/inventory/client';
import { defineClient, type EffectItem } from '@flagstone-engine/client';
import { Emitters } from '@flagstone-engine/particles/shared';
import { type Family, relicCard } from './relics.ts';
import { CleanseIntent, CleansingOffer, cursesModule, RiteChanged, WardChanged } from './shared.ts';
import { curseSigns } from './signs.ts';
import { THEME_CSS } from './theme.ts';

/** Each family's colour: the only saturated colours in the game (art-and-audio.md). Gnawing's is lighter than its icon, to read on parchment. */
export const FAMILY_COLOUR: Record<Family, string> = {
  leaden: '#b8bcc4',
  brine: '#6ab0f0',
  gnawing: '#ff8474',
  feeble: '#e09050',
  wightsworn: '#c8f8c8',
  whispering: '#c89af8',
};

/** The Ward bar (design.md, UI): salt-white, under the character frame, pulsing at 30 or less (R18). */
export const curses = defineClient(cursesModule, (ctx) => {
  // ---- The panel theme and the relic tooltip (#81) ----
  const theme = document.createElement('style');
  theme.dataset.theme = 'barrowtakers';
  theme.textContent = THEME_CSS;
  document.head.append(theme);
  const items = { get: (id: string) => ctx.use('inventory').item(id) };
  const tip = document.createElement('div');
  tip.className = 'bt-tip';
  tip.dataset.widget = 'relic-tooltip';
  tip.hidden = true;
  document.body.append(tip);
  /** Fills the tooltip for one relic; false when the item is not a relic. */
  const showCard = (item: string, x: number, y: number): boolean => {
    const card = relicCard(items.get(item));
    if (card === undefined) return false;
    tip.replaceChildren();
    const head = document.createElement('div');
    head.className = 'bt-tip-head';
    head.append(ctx.icon('barrowtakers:bt-icons', card.family ?? items.get(item)?.animation, 24));
    const name = document.createElement('span');
    name.className = 'bt-tip-name';
    name.textContent = card.name;
    head.append(name);
    const effect = document.createElement('div');
    effect.className = 'bt-tip-effect';
    effect.textContent = card.clean ? `Cleansed. ${card.effect}.` : card.effect;
    effect.style.color = card.family === undefined ? 'var(--bt-salt)' : FAMILY_COLOUR[card.family];
    const flavour = document.createElement('div');
    flavour.className = 'bt-tip-flavour';
    flavour.textContent = card.flavour;
    const grid = document.createElement('div');
    grid.className = 'bt-tip-grid';
    const row = (k: string, v: string, cls = '') => {
      const a = document.createElement('span');
      a.textContent = k;
      const b = document.createElement('span');
      b.textContent = v;
      if (cls !== '') b.className = cls;
      grid.append(a, b);
    };
    row('King', card.king);
    if (!card.clean) row('Weight', `${card.weight} on your Ward`);
    if (!card.clean) row('Cleanse', card.rank > 0 ? `name-rank ${card.rank}` : 'any rank');
    row('Value', `${card.value} groats`, 'bt-tip-value');
    tip.append(head, effect, flavour, grid);
    tip.hidden = false;
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;
    tip.style.left = `${Math.min(x + 16, window.innerWidth - w - 4)}px`;
    tip.style.top = `${Math.max(4, Math.min(y + 16, window.innerHeight - h - 4))}px`;
    return true;
  };
  // Every slot that holds an item carries data-item; a relic's plain title gives way to the card.
  let hovered: HTMLElement | null = null;
  let title = '';
  const leave = () => {
    if (hovered !== null && title !== '') hovered.title = title;
    hovered = null;
    tip.hidden = true;
  };
  // ENGINE-GAP: https://github.com/djcrafter999/flagstone-engine/issues/34. Remove when the engine can supply an item tooltip.
  document.addEventListener('mouseover', (e) => {
    const slot = (e.target as Element | null)?.closest?.('[data-item]') as HTMLElement | null;
    if (slot === hovered) return;
    leave();
    if (slot === null || !showCard(slot.dataset.item ?? '', e.clientX, e.clientY)) return;
    hovered = slot;
    title = slot.title;
    slot.title = '';
  });
  document.addEventListener('dragstart', leave);
  // A curse lasts as long as its relic is carried: its chip must not count down as if it would wear off.
  // ENGINE-GAP: https://github.com/djcrafter999/barrowtakers/issues/224. Remove when the engine can show a status without its seconds.
  ctx.onFrame(() => {
    for (const label of document.querySelectorAll('[data-status^="barrowtakers:curse_"] > span:last-child')) {
      const text = label.textContent ?? '';
      const plain = text.replace(/ \d+s$/, '');
      if (plain !== text) label.textContent = plain;
    }
  });
  let ward: { current: number; max: number; thin: boolean; weight: number; claimed: boolean } | null = null;
  ctx.on(WardChanged, (e) => {
    ward = e;
  });

  ctx.panel({
    id: 'curses:ward',
    title: 'Ward',
    hud: true,
    position: 'top-left',
    mount(el) {
      el.style.cssText = 'padding:4px 6px;background:#000a;border-radius:6px;min-width:150px;font:12px sans-serif;color:#f4f1e6';
      const style = document.createElement('style');
      style.textContent =
        '@keyframes bt-ward-pulse{0%,100%{box-shadow:0 0 0 0 #f4f1e600}50%{box-shadow:0 0 6px 2px #f4f1e6cc}}' +
        '.bt-ward-thin{animation:bt-ward-pulse 1s ease-in-out infinite}' +
        '@media (prefers-reduced-motion:reduce){.bt-ward-thin{animation:none;box-shadow:0 0 6px 2px #f4f1e6cc}}';
      const label = document.createElement('div');
      const track = document.createElement('div');
      track.style.cssText = 'height:8px;background:#333;border-radius:3px;overflow:hidden;margin-top:2px';
      const fill = document.createElement('div');
      fill.style.cssText = 'height:100%;background:#f4f1e6;width:100%';
      track.append(fill);
      el.append(style, label, track);
      el.dataset.widget = 'ward';
      el.hidden = true; // until the first Ward arrives: not over the character screen
      let last = '';
      ctx.onFrame(() => {
        const key = JSON.stringify(ward);
        if (key === last) return;
        last = key;
        el.hidden = ward === null;
        if (ward === null) return;
        const pct = ward.max > 0 ? (100 * ward.current) / ward.max : 0;
        fill.style.width = `${pct}%`;
        label.textContent = `Ward ${ward.current} / ${ward.max}${ward.claimed ? ' · hunted' : ''}${ward.weight > 0 ? `  (cursed weight ${ward.weight})` : ''}`;
        track.classList.toggle('bt-ward-thin', ward.thin);
        el.dataset.value = `${ward.current}/${ward.max}`;
      });
      return undefined;
    },
  });
  // ---- #83: while a Claimant is after you, the screen's edges pulse dark red (steady when the player asks for less motion) ----
  const hunted = document.createElement('div');
  hunted.dataset.widget = 'claimed';
  hunted.className = 'bt-claimed';
  hunted.hidden = true;
  ctx.onFrame(() => {
    const on = ward?.claimed === true;
    if (hunted.hidden === !on) return;
    // First among the panels: over the map, but under the bars and windows, so they stay readable.
    if (!hunted.isConnected) (document.querySelector('.tw-panels') ?? document.body).prepend(hunted);
    hunted.hidden = !on;
  });
  // ---- #237: another taker's curses by picture, not only by the colour of the motes (your own are the chips) ----
  ctx.effect({
    id: 'curses:signs',
    slot: 'screen',
    draw: (frame) => {
      const out: EffectItem[] = [];
      for (const e of ctx.entities()) {
        const ids = e.id === ctx.self() ? undefined : e.get(Emitters)?.ids;
        if (ids === undefined || ids.length === 0) continue;
        const at = ctx.where(e.id);
        if (at !== undefined && at.floor === frame.floor) out.push(...curseSigns(ids, at, frame));
      }
      return out;
    },
  });
  // ---- R27: Hessel's cleansing panel, and the rite's progress under the Ward bar ----
  type Offer = { slot: number; item: string; name: string; weight: number; fee: number; needs: number };
  let offers: Offer[] = [];
  let rite: { state: string; item: string; leftMs: number; at: number } | null = null;

  const panel = ctx.panel({
    id: 'curses:cleansing',
    title: 'Mother Hessel: the cleansing rite',
    position: 'center',
    mount(el) {
      el.style.cssText = 'min-width:320px;font:13px sans-serif';
      el.dataset.widget = 'cleansing';
      el.tabIndex = -1;
      let last = '';
      ctx.onFrame(() => {
        const key = JSON.stringify(offers);
        if (key === last) return;
        last = key;
        el.replaceChildren();
        const intro = document.createElement('p');
        intro.style.margin = '0 0 8px';
        intro.textContent =
          offers.length === 0
            ? 'You carry nothing with strings on it.'
            : 'Choose what to put down. Then step onto a free circle within a minute and stand: ten seconds for each weight.';
        el.append(intro);
        for (const o of offers) {
          const row = document.createElement('button');
          row.style.cssText =
            'display:flex;align-items:center;gap:8px;width:100%;margin:3px 0;padding:4px 8px;cursor:pointer;text-align:left';
          row.dataset.item = o.item;
          const card = relicCard(items.get(o.item));
          const icon = ctx.icon('barrowtakers:bt-icons', card?.family ?? items.get(o.item)?.animation, 24);
          const label = document.createElement('span');
          label.style.flex = '1';
          label.textContent = `${o.name} (weight ${o.weight}, ${o.weight * 10} s)`;
          const price = document.createElement('span');
          price.style.color = o.needs > 0 ? 'var(--bt-faded)' : 'var(--bt-gold)';
          price.textContent = o.needs > 0 ? `Needs ${o.needs} names` : `Fee ${o.fee} groats`;
          row.append(icon, label, price);
          // R28: a relic above the player's name-rank is shown greyed (its words stay readable) and cannot be chosen.
          if (o.needs > 0) {
            row.disabled = true;
            icon.style.opacity = '0.45';
          }
          row.onclick = () => {
            void ctx.send(CleanseIntent, { slot: o.slot });
            panel.close();
          };
          el.append(row);
        }
      });
      return undefined;
    },
  });
  ctx.on(CleansingOffer, (e) => {
    offers = e.relics;
    panel.open();
    panel.element.focus(); // the panel, not its first row: a stray key must not pay for a rite
  });
  ctx.bind('Escape', 'Close the cleansing panel', () => panel.close());
  ctx.on(RiteChanged, (e) => {
    rite = e.state === 'done' || e.state === 'cancelled' ? null : { ...e, at: performance.now() };
  });

  ctx.panel({
    id: 'curses:rite',
    title: 'Rite',
    hud: true,
    position: 'top-left',
    mount(el) {
      el.style.cssText = 'padding:4px 6px;background:#000a;border-radius:6px;min-width:150px;font:12px sans-serif;color:#f4f1e6';
      el.dataset.widget = 'rite';
      el.hidden = true;
      ctx.onFrame(() => {
        el.hidden = rite === null;
        if (rite === null) return;
        const left = Math.max(0, Math.ceil((rite.leftMs - (performance.now() - rite.at)) / 1000));
        el.textContent = rite.state === 'reach' ? `Rite: reach a circle (${left} s)` : `Rite: stand still (${left} s)`;
      });
      return undefined;
    },
  });
  return {};
});
