import type {} from '@flagstone-engine/audio/client';
import { defineClient } from '@flagstone-engine/client';
import { ambienceFor, barrowsModule, Kneeling, STAGES, WakeChanged } from './shared.ts';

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
    position: 'center',
    mount(host) {
      // The centre dock sits mid-screen; the bar belongs at the top centre, so it lives on the page itself.
      host.hidden = true;
      const el = document.createElement('div');
      (host.ownerDocument.body ?? host).append(el);
      el.style.cssText =
        'position:fixed;top:8px;left:50%;transform:translateX(-50%);padding:4px 8px;background:#000c;border-radius:6px;min-width:220px;font:12px sans-serif;color:#f4f1e6;text-align:center;pointer-events:none';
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
      return () => el.remove();
    },
  });
  return {};
});
