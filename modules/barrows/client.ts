import type {} from '@flagstone-engine/audio/client';
import { defineClient } from '@flagstone-engine/client';
import { ambienceFor, barrowsModule, Kneeling, STAGES, WakeChanged } from './shared.ts';

/**
 * Top centre. On a page as narrow as a phone that would be over the health bar, and on a touch screen under the engine's
 * window buttons: there it is the first thing in its dock at the top right, above the quest tracker.
 */
const WAKE_CSS = `
.bt-wake { order: -1; box-sizing: border-box; width: 236px; max-width: 100%; padding: 4px 8px; background: #000c; border-radius: 6px;
  font: 12px sans-serif; color: #f4f1e6; text-align: center; }
.tw-hud.bt-wake { pointer-events: none; }
@media (min-width: 641px) and (not (pointer: coarse)) {
  .bt-wake { position: fixed; top: 8px; left: 50%; transform: translateX(-50%); }
}
`;

/** The Wake bar (design.md, UI): top centre inside barrows, the stage name in its colour. */
export const barrows = defineClient(barrowsModule, (ctx) => {
  let wake: { wake: number; stage: number } = { wake: 0, stage: -1 };
  // Each Wake stage has its own ambience under the map's music; it goes quiet once the king is laid.
  let laid = false;
  let ambience: string | null = null;
  const setAmbience = () => {
    const next = ambienceFor(wake.stage, laid);
    if (next === ambience) return;
    ambience = next;
    if (ctx.has('audio')) ctx.use('audio').loop('barrow', next);
  };
  ctx.on(WakeChanged, (e) => {
    if (e.stage < 0) laid = false;
    wake = e;
    setAmbience();
  });
  ctx.on(Kneeling, (e) => {
    if (!e.laid) return;
    laid = true;
    setAmbience();
  });
  ctx.panel({
    id: 'barrows:wake',
    title: 'Wake',
    hud: true,
    position: 'top-right',
    mount(el) {
      el.classList.add('bt-wake');
      const style = document.createElement('style');
      style.textContent = WAKE_CSS;
      document.head.append(style);
      el.dataset.widget = 'wake';
      el.hidden = true; // until the server says which barrow this is: not over the character screen
      const label = document.createElement('div');
      const track = document.createElement('div');
      track.style.cssText = 'height:8px;background:#333;border-radius:3px;overflow:hidden;margin-top:2px';
      const fill = document.createElement('div');
      fill.style.cssText = 'height:100%;width:0%';
      track.append(fill);
      el.append(label, track);
      let last = '';
      ctx.onFrame(() => {
        const key = JSON.stringify(wake);
        if (key === last) return;
        last = key;
        const stage = STAGES[wake.stage];
        el.hidden = stage === undefined;
        if (stage === undefined) return;
        label.textContent = `${stage.name} · Wake ${wake.wake}`;
        label.style.color = stage.text;
        fill.style.width = `${wake.wake}%`;
        fill.style.background = stage.color;
        fill.style.boxShadow = `inset 0 0 0 1px ${stage.text}`; // Wrath's black-red is as dark as the empty track
        el.dataset.value = `${wake.wake}/${stage.name}`;
      });
      return () => style.remove();
    },
  });
  return {};
});
