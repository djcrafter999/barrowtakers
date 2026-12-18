import { defineClient } from '@flagstone-engine/client';
import { CleanseIntent, CleansingOffer, cursesModule, RiteChanged, WardChanged } from './shared.ts';

/** The Ward bar (design.md, UI): salt-white, under the character frame, pulsing at 30 or less (R18). */
export const curses = defineClient(cursesModule, (ctx) => {
  let ward: { current: number; max: number; thin: boolean; weight: number } | null = null;
  ctx.on(WardChanged, (e) => {
    ward = e;
  });

  ctx.panel({
    id: 'curses:ward',
    title: 'Ward',
    hud: true,
    position: 'top-left',
    mount(el) {
      el.style.cssText = 'padding:4px 6px;background:#0006;border-radius:6px;min-width:150px;font:12px sans-serif;color:#f4f1e6';
      const style = document.createElement('style');
      style.textContent =
        '@keyframes bt-ward-pulse{0%,100%{box-shadow:0 0 0 0 #f4f1e600}50%{box-shadow:0 0 6px 2px #f4f1e6cc}}' +
        '.bt-ward-thin{animation:bt-ward-pulse 1s ease-in-out infinite}';
      const label = document.createElement('div');
      const track = document.createElement('div');
      track.style.cssText = 'height:8px;background:#333;border-radius:3px;overflow:hidden;margin-top:2px';
      const fill = document.createElement('div');
      fill.style.cssText = 'height:100%;background:#f4f1e6;width:100%';
      track.append(fill);
      el.append(style, label, track);
      el.dataset.widget = 'ward';
      let last = '';
      ctx.onFrame(() => {
        const key = JSON.stringify(ward);
        if (key === last) return;
        last = key;
        el.hidden = ward === null;
        if (ward === null) return;
        const pct = ward.max > 0 ? (100 * ward.current) / ward.max : 0;
        fill.style.width = `${pct}%`;
        label.textContent = `Ward ${ward.current} / ${ward.max}${ward.weight > 0 ? `  (cursed weight ${ward.weight})` : ''}`;
        track.classList.toggle('bt-ward-thin', ward.thin);
        el.dataset.value = `${ward.current}/${ward.max}`;
      });
      return undefined;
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
            'display:flex;justify-content:space-between;gap:16px;width:100%;margin:3px 0;padding:5px 8px;cursor:pointer;background:#1a1d27;color:#dde;border:1px solid #445;border-radius:4px';
          row.innerHTML = '<span></span><span></span>';
          (row.children[0] as HTMLElement).textContent = `${o.name} (weight ${o.weight}, ${o.weight * 10} s)`;
          (row.children[1] as HTMLElement).textContent = o.needs > 0 ? `Needs ${o.needs} names` : `${o.fee} groats`;
          // R28: a relic above the player's name-rank is shown greyed and cannot be chosen.
          if (o.needs > 0) {
            row.disabled = true;
            row.style.cursor = 'default';
            row.style.opacity = '0.45';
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
  });
  ctx.on(RiteChanged, (e) => {
    rite = e.state === 'done' || e.state === 'cancelled' ? null : { ...e, at: performance.now() };
  });

  ctx.panel({
    id: 'curses:rite',
    title: 'Rite',
    hud: true,
    position: 'top-left',
    mount(el) {
      el.style.cssText = 'padding:4px 6px;background:#0006;border-radius:6px;min-width:150px;font:12px sans-serif;color:#f4f1e6';
      el.dataset.widget = 'rite';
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
