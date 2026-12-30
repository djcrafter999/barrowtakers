import type {} from '@flagstone-engine/inventory/client';
import { defineClient } from '@flagstone-engine/client';
import { relicCard } from '../curses/relics.ts';
import { type TipId, TipShown, tipsModule } from './shared.ts';

interface Tip {
  title: string;
  text: string;
  /** What the tip explains, ringed while it shows; the tip sits below it, clear of the taker mid-screen. Undefined: top centre. */
  anchor?: string;
}

/** The tips' words. Wake timings and amounts stay out of them: the balance changes those. */
const TEXT: Record<TipId, Tip> = {
  start: {
    title: 'Welcome to Marrowby',
    text: 'Walk with WASD, the arrow keys or a click. Press E beside someone to talk. Follow the road east to the Market Cross and find Old Pell: he knows where a new taker starts.',
  },
  wake: {
    title: 'The Wake',
    text: 'The barrow wakes while you are inside, and faster when you lift a relic or crack a seal-stone. The higher the bar, the more dead get up. When it turns red, go home. Click a creature to fight it, a cist to crack it, and what falls out to lift it.',
    anchor: '[data-widget="wake"]',
  },
  curse: {
    title: 'You are cursed',
    text: 'Every relic carries a curse, and this icon is yours. It lifts when the relic leaves your bag.',
    anchor: '[data-status^="barrowtakers:curse_"]',
  },
  ward: {
    title: 'Your Ward',
    text: 'Cursed relics wear this bar down wherever you go. Before it runs out, sell them to Tallow or have Mother Hessel cleanse them. At nothing, a Claimant comes for you.',
    anchor: '[data-widget="ward"]',
  },
};

/** How long a tip waits for its widget to appear before it is dropped (a charm can ward the curse away: no icon). */
const ANCHOR_WAIT_MS = 3000;

/** A page this narrow (CSS pixels) has no room for a tip beside the bars. */
const NARROW = 640;

const STYLE = `
.bt-hint { position: fixed; z-index: 890; width: 270px; padding: 8px 10px; pointer-events: none;
  background: radial-gradient(ellipse at 30% 20%, var(--bt-parchment-light), var(--bt-parchment) 70%);
  border: 2px solid var(--bt-iron); outline: 1px solid var(--bt-iron-dark); box-shadow: 0 4px 14px #000c;
  color: var(--bt-ink); font: 13px/1.4 Georgia, 'Times New Roman', serif; }
.bt-hint[hidden], .bt-hint-ring[hidden] { display: none; }
.bt-hint b { display: block; color: var(--bt-salt); margin-bottom: 3px; }
.bt-hint button { display: block; margin: 6px 0 0 auto; padding: 2px 10px; pointer-events: auto; cursor: pointer;
  background: linear-gradient(#4a4a44, #33332f); color: var(--bt-salt); border: 1px solid var(--bt-iron); border-radius: 2px; font: inherit; }
.bt-hint button:hover { border-color: var(--bt-salt); }
.bt-hint-ring { position: fixed; z-index: 889; pointer-events: none; border: 2px solid var(--bt-gold); border-radius: 6px; }
`;

/** One tip at a time, beside the bar or icon it explains, until Got it or its time is up. */
export const tips = defineClient(tipsModule, (ctx) => {
  const style = document.createElement('style');
  style.textContent = STYLE;
  document.head.append(style);
  const card = document.createElement('div');
  card.className = 'bt-hint';
  card.dataset.widget = 'tip';
  card.hidden = true;
  const title = document.createElement('b');
  const text = document.createElement('span');
  const ok = document.createElement('button');
  ok.textContent = 'Got it';
  card.append(title, text, ok);
  const ring = document.createElement('div');
  ring.className = 'bt-hint-ring';
  ring.hidden = true;
  document.body.append(ring, card);

  const queue: { tip: TipId; text: string }[] = [];
  /** The tip whose turn it is; `at`: when it began to show, or to wait for its widget. */
  let now: { tip: TipId; text: string; at: number; seen: boolean } | undefined;
  const next = () => {
    now = undefined;
    card.hidden = true;
    ring.hidden = true;
  };
  ok.onclick = () => {
    next();
    ok.blur(); // the keys go back to the game
  };

  ctx.bind('Escape', 'Close the tip', () => {
    if (now?.seen === true) next();
  });

  ctx.on(TipShown, (e) => {
    const relic = e.item === undefined ? undefined : relicCard(ctx.use('inventory').item(e.item));
    queue.push({ tip: e.tip, text: relic === undefined ? TEXT[e.tip].text : `${TEXT[e.tip].text} The ${relic.name} is ${relic.effect}.` });
  });
  const visible = (selector: string) => {
    const box = document.querySelector(selector)?.getBoundingClientRect();
    return box !== undefined && box.width > 0 ? box : undefined;
  };

  ctx.onFrame(() => {
    if (now === undefined) {
      const first = queue.shift();
      if (first === undefined) return;
      now = { ...first, at: performance.now(), seen: false };
    }
    const { anchor, title: heading } = TEXT[now.tip];
    const box = anchor === undefined ? undefined : visible(anchor);
    const waited = performance.now() - now.at;
    if (anchor !== undefined && box === undefined) {
      // Not there yet, or gone again (the barrow left, the relic sold).
      if (now.seen || waited > ANCHOR_WAIT_MS) next();
      return;
    }
    if (!now.seen) {
      now = { ...now, seen: true, at: performance.now() };
      title.textContent = heading;
      text.textContent = now.text;
      card.dataset.tip = now.tip;
      card.hidden = false;
    } else if (now.tip === 'start' ? queue.length > 0 || visible('[data-panel="dialogue:window"]') !== undefined : waited > ctx.config.showMs) {
      // The welcome has no clock: it goes at the first talk, or when the next tip is due.
      next();
      return;
    }
    ring.hidden = box === undefined;
    if (box !== undefined) {
      ring.style.left = `${box.left - 4}px`;
      ring.style.top = `${box.top - 4}px`;
      ring.style.width = `${box.width + 4}px`;
      ring.style.height = `${box.height + 4}px`;
    }
    const left = (box === undefined ? window.innerWidth / 2 : box.left + box.width / 2) - card.offsetWidth / 2;
    let top = box === undefined ? 12 : box.bottom + 10;
    // On a phone a tip is as wide as the page: under the bars, so health stays in sight, if that keeps it off the taker.
    const bars = window.innerWidth <= NARROW ? document.querySelector('.tw-dock-top-left')?.getBoundingClientRect() : undefined;
    if (bars !== undefined) top = Math.max(top, Math.min(bars.bottom + 10, window.innerHeight / 2 - 48 - card.offsetHeight));
    card.style.left = `${Math.max(4, Math.min(left, window.innerWidth - card.offsetWidth - 4))}px`;
    card.style.top = `${Math.max(4, Math.min(top, window.innerHeight - card.offsetHeight - 4))}px`;
  });
  return {};
});
