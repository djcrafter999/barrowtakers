// ENGINE-GAP: https://github.com/djcrafter999/flagstone-engine/issues/16. Remove when the engine can theme windows and slots without !important.
/**
 * The Barrowtakers look for every panel (art-and-audio.md, UI feel): dark parchment with iron
 * corners, bone text and salt-white highlights. The engine's windows and slots are plain classes and
 * inline styles, so the theme is a stylesheet over them; the colours are CSS variables a later pass can tune.
 */
export const THEME_CSS = `
:root {
  --bt-parchment: #2e2619;
  --bt-parchment-light: #3d3322;
  --bt-ink: #e8dcc0;
  --bt-faded: #b5a688;
  --bt-salt: #f4f1e6;
  --bt-iron: #5c6168;
  --bt-iron-dark: #2a2d31;
  --bt-gold: #c9a95a;
  --tw-ui-bg: var(--bt-parchment);
  --tw-ui-fg: var(--bt-ink);
  --tw-ui-accent: #7a6a3c;
  --tw-ui-font: 14px Georgia, 'Times New Roman', serif;
}
.tw-window, .tw-ui-panel {
  background:
    radial-gradient(circle at 5px 5px, var(--bt-iron) 2.5px, transparent 3px),
    radial-gradient(circle at calc(100% - 5px) 5px, var(--bt-iron) 2.5px, transparent 3px),
    radial-gradient(circle at 5px calc(100% - 5px), var(--bt-iron) 2.5px, transparent 3px),
    radial-gradient(circle at calc(100% - 5px) calc(100% - 5px), var(--bt-iron) 2.5px, transparent 3px),
    radial-gradient(ellipse at 30% 20%, var(--bt-parchment-light), var(--bt-parchment) 70%) !important;
  border: 2px solid var(--bt-iron) !important;
  outline: 1px solid var(--bt-iron-dark);
  border-radius: 3px !important;
  box-shadow: 0 4px 18px #000a, inset 0 0 24px #0006 !important;
  color: var(--bt-ink);
  font-family: Georgia, 'Times New Roman', serif;
}
.tw-window-title {
  background: linear-gradient(var(--bt-iron), var(--bt-iron-dark)) !important;
  border-radius: 0 !important;
  border-bottom: 1px solid #000;
  color: var(--bt-salt);
  letter-spacing: 0.04em;
  font-variant: small-caps;
}
.tw-window-title button { color: var(--bt-faded) !important; }
.tw-window-body { color: var(--bt-ink); }
.tw-window button:not(:disabled), .tw-ui-panel button:not(.tw-ui-link) {
  background: linear-gradient(#4a4a44, #33332f) !important;
  color: var(--bt-salt) !important;
  border: 1px solid var(--bt-iron) !important;
  border-radius: 2px !important;
  font-family: inherit;
}
.tw-window button:not(:disabled):hover { border-color: var(--bt-salt) !important; }
.tw-window input, .tw-ui-panel input { background: #1d1810; color: var(--bt-ink); border: 1px solid var(--bt-iron); }
[data-slot] {
  background: radial-gradient(#201a10, #15110a) !important;
  border: 1px solid var(--bt-iron) !important;
  border-radius: 2px !important;
}
/* Readable text: nothing under 12 px (the engine writes 9-11 px inline), and greys that hold on parchment. */
.tw-panels [style*="font-size: 9px"], .tw-panels [style*="font-size: 10px"], .tw-panels [style*="font-size: 11px"] { font-size: 12px !important; }
.tw-window [style*="color: rgb(102, 102, 119)"], .tw-window [style*="color: rgb(136, 136, 153)"] { color: var(--bt-faded) !important; }
[data-panel="inventory:equipment"] [data-slot] { line-height: 1; text-align: center; }
[data-panel="skills:hotbar"] [data-slot] > span:first-child, [data-panel="skills:hotbar"] [data-slot] > span:nth-child(2) { color: var(--bt-salt) !important; text-shadow: 0 0 2px #000, 0 0 2px #000; }
[data-panel="stats:frame"] [data-stat]:not([data-stat="level"], [data-stat="xp"]) { height: 15px !important; }
[data-panel="stats:frame"] [data-stat] > div:last-child { line-height: 15px !important; text-shadow: 0 0 2px #000, 0 0 2px #000 !important; }
[data-panel="stats:frame"], [data-panel="combat:target"] { background: #000a !important; }
.tw-chat-log { background: #14161ed9 !important; }
.tw-window button:disabled { background: #1d1810 !important; color: var(--bt-faded) !important; border: 1px solid var(--bt-iron-dark) !important; cursor: default !important; font-family: inherit; }
.tw-ui-panel button.tw-ui-link { color: var(--bt-gold); }
/* Where the keyboard is. */
.tw-panels :focus-visible, .tw-ui-panel :focus-visible, .bt-hint :focus-visible { outline: 2px solid var(--bt-salt) !important; outline-offset: 1px; }
[data-slot]:hover { border-color: var(--bt-salt) !important; box-shadow: 0 0 4px #f4f1e680; }
/* The Ward has its own labelled bar (the curses module): not a second, nameless one among health and focus. */
[data-panel="stats:frame"] [data-stat="ward"] { display: none; }
.bt-tip {
  position: fixed;
  z-index: 1000;
  pointer-events: none;
  max-width: 260px;
  padding: 8px 10px;
  background: radial-gradient(ellipse at 30% 20%, var(--bt-parchment-light), var(--bt-parchment) 70%);
  border: 2px solid var(--bt-iron);
  outline: 1px solid var(--bt-iron-dark);
  box-shadow: 0 4px 14px #000c;
  color: var(--bt-ink);
  font: 12px/1.35 Georgia, 'Times New Roman', serif;
}
.bt-tip-head { display: flex; gap: 8px; align-items: center; margin-bottom: 4px; }
.bt-tip-name { font-weight: bold; font-size: 13px; color: var(--bt-salt); }
.bt-tip-effect { margin: 2px 0 4px; }
.bt-tip-flavour { color: var(--bt-faded); font-style: italic; margin-bottom: 6px; }
.bt-tip-grid { display: grid; grid-template-columns: auto 1fr; gap: 1px 10px; border-top: 1px solid var(--bt-iron); padding-top: 4px; }
.bt-tip-grid span:nth-child(odd) { color: var(--bt-faded); }
.bt-tip-grid span:nth-child(even) { color: var(--bt-ink); }
.bt-tip-value { color: var(--bt-gold) !important; }
@keyframes bt-claimed-pulse {
  0%, 100% { box-shadow: inset 0 0 60px 10px #5a0a0a99; }
  50% { box-shadow: inset 0 0 110px 34px #8a1010dd; }
}
.bt-claimed {
  position: fixed;
  inset: 0;
  pointer-events: none;
  animation: bt-claimed-pulse 1.4s ease-in-out infinite;
}
.bt-claimed[hidden] { display: none; }
@media (prefers-reduced-motion: reduce) {
  .bt-claimed { animation: none; box-shadow: inset 0 0 90px 24px #7a0e0ecc; }
}
`;
