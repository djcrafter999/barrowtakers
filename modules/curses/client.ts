import { defineClient } from '@flagstone-engine/client';
import { cursesModule, WardChanged } from './shared.ts';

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
  return {};
});
