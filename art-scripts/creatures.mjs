/**
 * The small creatures of the barrows and the Downs, drawn in code:
 * rat, crab, barrow hound, marsh-hound, moth, Lid crawler and adder.
 *
 *   node art-scripts/creatures.mjs [out-folder]     (default data/art-out)
 *
 * Drawn on the game's 32 px grid and saved at 1x, the same pixel size as
 * the LPC tiles and figures (docs/art-and-audio.md). Shapes are shaded
 * ellipses and lines lit from the top left, outlined in a darker shade of
 * whatever they touch, as LPC art is.
 *
 * Every sheet is 5 x 5 frames of 32 px, in the layout
 * content/sprites/bt-<name>.sprite.json reads: rows south, west, east,
 * north of [idle, step, step, attack, attack], then [death, death].
 */
import { join } from 'node:path';
import { Canvas, scaleFor } from './lib/pixelkit.mjs';

const out = process.argv[2] ?? 'data/art-out';
const TILE = 32; // flagstone.config.ts tileSize
const S = 32; // the grid we draw on: the tile itself
const SCALE = scaleFor(TILE, S); // 1

// ---- colour ----------------------------------------------------------------

const rgb = (hex) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
const hex = (c) => `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
const mix = (a, b, t) => hex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * t));
const LIGHT = '#fff4dc';
const DEEP = '#120c10';
/** Four tones of a material: dark, base, light, highlight. */
const ramp = (base) => [mix(base, DEEP, 0.38), base, mix(base, LIGHT, 0.22), mix(base, LIGHT, 0.42)];

// ---- drawing ---------------------------------------------------------------

/** A shaded ellipse: lit from the top left, darker toward the bottom-right rim. */
function blob(c, cx, cy, rx, ry, base) {
  const [dark, mid, light, high] = ramp(base);
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const nx = (x + 0.5 - cx) / rx;
      const ny = (y + 0.5 - cy) / ry;
      const d = nx * nx + ny * ny;
      if (d > 1) continue;
      const lit = -(0.55 * nx + 0.83 * ny);
      c.set(x, y, lit > 0.5 && d < 0.45 ? high : lit > 0.12 ? light : lit < -0.4 || (d > 0.7 && lit < 0) ? dark : mid);
    }
}
/** A line `w` pixels thick. */
function line(c, x0, y0, x1, y1, color, w = 1) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / n);
    const y = Math.round(y0 + ((y1 - y0) * i) / n);
    for (let j = 0; j < w; j++) c.set(x + (Math.abs(x1 - x0) > Math.abs(y1 - y0) ? 0 : j), y + (Math.abs(x1 - x0) > Math.abs(y1 - y0) ? j : 0), color);
  }
}
/** A path of points as a line. */
const path = (c, pts, color, w = 1) => pts.slice(1).forEach((p, i) => line(c, pts[i][0], pts[i][1], p[0], p[1], color, w));
/** An eye: a bright pixel with a lighter glint above it. */
const eye = (c, x, y, color) => { c.set(x, y, color); c.set(x, y - 1, mix(color, LIGHT, 0.6)); };

/** Outline every empty pixel that touches the figure, in a deep shade of what it touches. */
function outline(c) {
  const at = (x, y) => (x < 0 || y < 0 || x >= S || y >= S ? null : c.get(x, y));
  const edge = [];
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      if (at(x, y)[3] > 0) continue;
      const n = [at(x, y + 1), at(x + 1, y), at(x - 1, y), at(x, y - 1)].find((p) => p && p[3] === 255);
      if (n) edge.push([x, y, mix(hex(n.slice(0, 3)), DEEP, 0.62)]);
    }
  for (const [x, y, col] of edge) c.set(x, y, col);
  return c;
}
/** A copy of `c` moved by dx, dy. */
function moved(c, dx, dy) {
  const m = new Canvas(S, S);
  m.blit(c, 0, 0, S, S, dx, dy);
  return m;
}
/** Mirror left to right. */
function flipX(c) {
  const m = new Canvas(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) m.data.set(c.get(x, y), (y * S + S - 1 - x) * 4);
  return m;
}
/** On its back: upside down, resting on the floor. */
function onBack(c) {
  const m = new Canvas(S, S);
  let top = S;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (c.get(x, y)[3] > 0) top = Math.min(top, y);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const ty = S - 1 - y + top - 1;
    if (ty >= 0 && ty < S) m.data.set(c.get(x, y), (ty * S + x) * 4);
  }
  return m;
}
/** Grey toward stone and fade (death). */
function ashen(c, fade) {
  for (let i = 0; i < c.data.length; i += 4) {
    if (c.data[i + 3] === 0) continue;
    const g = 0.3 * c.data[i] + 0.59 * c.data[i + 1] + 0.11 * c.data[i + 2];
    c.data[i] = c.data[i + 1] = c.data[i + 2] = Math.round(g * 0.75 + 28);
    c.data[i + 3] = Math.round(255 * fade);
  }
  return c;
}

/**
 * A sheet from `draw(c, dir, step, bite)`: dir is south, west or north
 * (east mirrors west), step 0 (stand), 1 or 2 (the two steps), bite true
 * on the lunge frame.
 */
function sheet(name, draw) {
  const one = (dir, step, bite = false, dead = false) => {
    const c = new Canvas(S, S);
    draw(c, dir === 'east' ? 'west' : dir, step, bite, dead);
    return outline(dir === 'east' ? flipX(c) : c);
  };
  const fwd = { south: [0, 1], west: [-1, 0], east: [1, 0], north: [0, -1] };
  const sheet = new Canvas(S * 5, S * 5);
  ['south', 'west', 'east', 'north'].forEach((dir, row) => {
    const [fx, fy] = fwd[dir];
    const frames = [one(dir, 0), one(dir, 1), one(dir, 2), moved(one(dir, 0), -fx, -fy), moved(one(dir, 0, true), 2 * fx, 2 * fy)];
    frames.forEach((f, i) => sheet.blit(f, 0, 0, S, S, i * S, row * S));
  });
  const dead = onBack(one('west', 0, false, true));
  sheet.blit(ashen(dead, 0.85), 0, 0, S, S, 0, 4 * S);
  sheet.blit(ashen(moved(onBack(one('west', 0, false, true)), 0, 2), 0.4), 0, 0, S, S, S, 4 * S);
  sheet.save(join(out, `bt-${name}.png`), SCALE);
}

/** A leg's swing for a step: legs of set 0 go one way, set 1 the other. */
const swing = (step, set, amount) => (step === 0 ? 0 : (step === 1) === (set === 0) ? amount : -amount);

// ---- rat (mound rat) -------------------------------------------------------

sheet('rat', (c, dir, step, bite) => {
  const fur = '#7b7066';
  const [dark] = ramp(fur);
  const pink = '#c4948a';
  const eyeC = '#f0b848';
  if (dir === 'west') {
    for (const [x, set] of [[12, 1], [21, 0]]) line(c, x, 25, x + swing(step, set, 2), 29, dark, 2);
    path(c, [[24, 25], [27, 27], [30, 27], [31, 25]], mix(pink, DEEP, 0.2));
    blob(c, 19, 22, 6.5, 5.5, fur);
    blob(c, 15, 23, 7, 4.5, fur);
    blob(c, 9, 22, 4.5, 3.6, fur);
    blob(c, 5.5, 23.5, 2.6, 2, fur);
    blob(c, 10.5, 18.5, 2, 2.2, fur);
    c.set(10, 18, pink);
    eye(c, 7, 22, eyeC);
    c.set(3, 23, pink);
    for (const [x, set] of [[10, 0], [19, 1]]) { line(c, x, 25, x + swing(step, set, 2), 29, fur, 2); c.set(x + swing(step, set, 2) - 1, 29, pink); }
    if (bite) { c.set(3, 25, '#efe6d2'); c.set(4, 25, '#efe6d2'); }
  } else if (dir === 'south') {
    blob(c, 16, 20, 7.5, 6, fur);
    blob(c, 10.5, 15.5, 2.6, 2.6, fur);
    blob(c, 21.5, 15.5, 2.6, 2.6, fur);
    c.set(10, 15, pink); c.set(21, 15, pink);
    blob(c, 16, 21, 5, 4.2, fur);
    blob(c, 16, 25, 2.6, 2, fur);
    eye(c, 13, 21, eyeC); eye(c, 19, 21, eyeC);
    c.set(15, 26, pink); c.set(16, 26, pink);
    for (const [x, set] of [[11, 0], [21, 1]]) { const lift = Math.max(0, swing(step, set, 1)); line(c, x, 26, x, 29 - lift, fur, 2); c.set(x, 29 - lift, pink); c.set(x + 1, 29 - lift, pink); }
    if (bite) { c.set(15, 27, '#efe6d2'); c.set(16, 27, '#efe6d2'); }
  } else {
    path(c, [[16, 26], [17, 28], [15, 30], [16, 31]], mix(pink, DEEP, 0.2));
    for (const [x, set] of [[11, 0], [21, 1]]) { const lift = Math.max(0, swing(step, set, 1)); line(c, x, 24, x, 29 - lift, dark, 2); }
    blob(c, 16, 21, 7.5, 6.2, fur);
    blob(c, 16, 14, 4.5, 3.5, fur);
    blob(c, 11.5, 11.5, 2.4, 2.4, fur);
    blob(c, 20.5, 11.5, 2.4, 2.4, fur);
    if (bite) { c.set(12, 10, '#efe6d2'); c.set(20, 10, '#efe6d2'); }
  }
});

// ---- crab (shore crab) -----------------------------------------------------

sheet('crab', (c, dir, step, bite) => {
  const shell = '#8a6a48';
  const claw = '#a85c3c';
  const leg = mix(shell, DEEP, 0.25);
  const eyeC = '#f2c858';
  if (dir === 'west') {
    for (let i = 0; i < 4; i++) { const x = 13 + i * 4; const s = swing(step, i % 2, 1); line(c, x, 25, x - 2 + s, 29, leg); }
    blob(c, 18, 22, 8.5, 5, shell);
    line(c, 11, 22, 8, 21, claw, 2);
    blob(c, 5.5, 20, 3.4, 3, claw);
    c.set(3, 19, bite ? '#efe6d2' : mix(claw, DEEP, 0.5));
    if (bite) c.set(2, 20, '#efe6d2');
    line(c, 12, 18, 12, 16, leg); eye(c, 12, 15, eyeC);
    line(c, 15, 18, 15, 16, leg); eye(c, 15, 15, eyeC);
  } else {
    const north = dir === 'north';
    for (const side of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const lift = swing(step, (i + (side > 0 ? 1 : 0)) % 2, 1);
        const x0 = 16 + side * 8;
        const y0 = 21 + i * 2;
        path(c, [[x0, y0], [x0 + side * 4, y0 - 1 + lift], [x0 + side * 6, y0 + 3 + lift]], leg);
      }
    for (const side of [-1, 1]) {
      line(c, 16 + side * 6, 19, 16 + side * 9, 15, claw, 2);
      blob(c, 16 + side * 10, 12, 3.4, 3.2, claw);
      c.set(16 + side * 10, 9 + (bite ? 1 : 0), bite ? '#efe6d2' : mix(claw, DEEP, 0.5));
    }
    blob(c, 16, 21, 9, 5.5, shell);
    if (!north) { eye(c, 13, 17, eyeC); eye(c, 19, 17, eyeC); }
  }
});

// ---- hounds: one shape, two coats ------------------------------------------

function hound(coat, eyeC) {
  return (c, dir, step, bite) => {
    const [dark] = ramp(coat);
    const paw = mix(coat, DEEP, 0.55);
    if (dir === 'west') {
      for (const [x, set] of [[11, 1], [24, 0]]) { const s = swing(step, set, 3); path(c, [[x, 20], [x + s / 2, 25], [x + s, 30]], dark, 2); }
      path(c, [[27, 15], [29, 12], [31, 9]], coat, 2);
      blob(c, 23, 16.5, 5, 5, coat);
      blob(c, 17, 17, 8, 4.5, coat);
      blob(c, 10, 16.5, 5, 5.5, coat);
      blob(c, 7, 11, 4.2, 3.6, coat);
      blob(c, 3.5, 12.5, 2.8, 1.9, coat);
      line(c, 8, 8, 9, 5, dark, 2);
      eye(c, 6, 11, eyeC);
      c.set(1, 12, paw);
      for (const [x, set] of [[9, 0], [22, 1]]) { const s = swing(step, set, 3); path(c, [[x, 20], [x + s / 2, 25], [x + s, 30]], coat, 2); c.set(x + s - 1, 30, paw); }
      if (bite) { c.set(2, 14, '#efe6d2'); c.set(3, 14, '#efe6d2'); c.set(4, 14, '#efe6d2'); }
    } else if (dir === 'south') {
      blob(c, 16, 19, 6.5, 6.5, coat);
      for (const [x, set] of [[13, 0], [19, 1]]) { const lift = Math.max(0, swing(step, set, 2)); line(c, x, 23, x, 30 - lift, coat, 2); c.set(x, 30 - lift, paw); c.set(x + 1, 30 - lift, paw); }
      line(c, 11, 8, 10, 4, dark, 2); line(c, 21, 8, 22, 4, dark, 2);
      blob(c, 16, 10, 5.2, 4.6, coat);
      blob(c, 16, 14, 2.8, 2.2, coat);
      eye(c, 13, 10, eyeC); eye(c, 19, 10, eyeC);
      c.set(15, 15, paw); c.set(16, 15, paw);
      if (bite) for (let x = 14; x <= 17; x++) c.set(x, 17, '#efe6d2');
    } else {
      for (const [x, set] of [[12, 0], [20, 1]]) { const lift = Math.max(0, swing(step, set, 2)); line(c, x, 23, x, 30 - lift, dark, 2); }
      blob(c, 16, 18, 7.5, 7, coat);
      path(c, [[16, 22], [17, 26], [16, 29]], coat, 2);
      line(c, 12, 6, 11, 2, dark, 2); line(c, 20, 6, 21, 2, dark, 2);
      blob(c, 16, 8, 4.6, 4, coat);
      if (bite) { c.set(14, 3, '#efe6d2'); c.set(18, 3, '#efe6d2'); }
    }
  };
}
sheet('hound', hound('#7a4a30', '#f29a3c'));
sheet('marsh_hound', hound('#5c6844', '#dfe676'));

// ---- moth (ash moth): flies, so its steps are wingbeats ---------------------

sheet('moth', (c, dir, step, bite, dead) => {
  const wing = '#b0a898';
  const body = '#5e564e';
  const eyeC = '#ff9a3a';
  const up = step === 1;
  const lift = up ? -2 : 0;
  // A soft shadow on the floor: the moth hovers.
  if (!dead) for (let x = 12; x <= 20; x++) c.set(x, 30, '#00000040');
  if (dir === 'west') {
    if (up) blob(c, 18, 12 + lift, 4, 5, wing);
    else blob(c, 19, 21, 5.5, 3, wing);
    c.set(18, up ? 11 + lift : 21, mix(eyeC, DEEP, 0.3));
    blob(c, 17, 18 + lift, 6, 2.6, body);
    blob(c, 10, 17 + lift, 2.6, 2.4, body);
    path(c, [[9, 15 + lift], [7, 11 + lift], [5, 10 + lift]], body);
    eye(c, 9, 17 + lift, eyeC);
    if (bite) { c.set(7, 19 + lift, eyeC); c.set(6, 20 + lift, mix(eyeC, LIGHT, 0.5)); }
  } else {
    const ry = up ? 3.5 : 5.5;
    for (const side of [-1, 1]) {
      blob(c, 16 + side * (up ? 6 : 8), 13 + lift, up ? 5 : 7, ry, wing);
      blob(c, 16 + side * 6, 21 + lift, 4.5, up ? 3 : 4, wing);
      c.set(16 + side * (up ? 6 : 8), 13 + lift, mix(eyeC, DEEP, 0.35));
    }
    blob(c, 16, 17 + lift, 2.2, 6.5, body);
    blob(c, 16, 10 + lift, 2.6, 2.2, body);
    path(c, [[15, 9 + lift], [13, 5 + lift], [11, 4 + lift]], body);
    path(c, [[17, 9 + lift], [19, 5 + lift], [21, 4 + lift]], body);
    if (dir === 'south') { eye(c, 15, 11 + lift, eyeC); eye(c, 17, 11 + lift, eyeC); }
    if (bite) { c.set(15, 13 + lift, eyeC); c.set(17, 13 + lift, eyeC); }
  }
});

// ---- Lid crawler: a black and old-gold centipede ---------------------------

sheet('lid_crawler', (c, dir, step, bite) => {
  const shell = '#2c2826';
  const gold = '#b08a40';
  const eyeC = '#f0c850';
  const n = 7;
  if (dir === 'west') {
    for (let i = 0; i < n; i++) {
      const x = 8 + i * 3.4;
      const y = 24 + Math.round(Math.sin(i * 0.9 + step) * 0.6);
      const s = (i + step) % 2 === 0 ? 1 : -1;
      line(c, Math.round(x), y + 2, Math.round(x) + s, y + 5, gold);
      blob(c, x, y, 2.4, 2.8, shell);
      c.set(Math.round(x) - 1, y - 2, gold);
    }
    blob(c, 5, 23, 3.4, 3, shell);
    eye(c, 4, 22, eyeC);
    line(c, 2, 25, 1, 27, gold); line(c, 3, 26, 3, 28, gold);
    if (bite) { c.set(0, 26, '#f4e6b0'); c.set(2, 29, '#f4e6b0'); }
  } else {
    const south = dir === 'south';
    for (let i = 0; i < n; i++) {
      const y = south ? 6 + i * 3.3 : 26 - i * 3.3;
      const x = 16 + Math.round(Math.sin(i * 0.9 + step) * 0.6);
      const s = (i + step) % 2 === 0 ? 1 : -1;
      line(c, x - 3, Math.round(y), x - 6, Math.round(y) + s, gold);
      line(c, x + 3, Math.round(y), x + 6, Math.round(y) - s, gold);
      blob(c, x, y, 3, 2.2, shell);
      c.set(x, Math.round(y) - 1, gold);
    }
    const hy = south ? 28 : 3;
    blob(c, 16, hy, 3.4, 2.6, shell);
    const m = south ? 1 : -1;
    line(c, 13, hy + m, 12, hy + 3 * m, gold); line(c, 19, hy + m, 20, hy + 3 * m, gold);
    if (south) { eye(c, 14, hy, eyeC); eye(c, 18, hy, eyeC); }
    if (bite) { c.set(13, hy + 3 * m, '#f4e6b0'); c.set(19, hy + 3 * m, '#f4e6b0'); }
  }
});

// ---- adder: a body laid along a wave, so slithering is a phase shift -------

sheet('adder', (c, dir, step, bite) => {
  const scale = '#80784a';
  const zig = '#2e2a1c';
  const eyeC = '#e8503a';
  const phase = step * 1.7;
  const len = 13;
  const pts = [];
  for (let i = 0; i < len; i++) {
    const wave = 2.2 * Math.sin((i + phase) * 0.75);
    if (dir === 'west') pts.push([6 + i * 1.9, 24 + wave]);
    else if (dir === 'south') pts.push([16 + wave, 27 - i * 1.9]);
    else pts.push([16 + wave, 5 + i * 1.9]);
  }
  for (let i = len - 1; i >= 0; i--) { const r = i > len - 4 ? 1.2 + (len - 1 - i) * 0.3 : 2.1; blob(c, pts[i][0], pts[i][1], r, r, scale); }
  for (let i = 1; i < len - 2; i++) if (i % 2 === 0) { const [x, y] = pts[i]; c.set(Math.round(x), Math.round(y), zig); c.set(Math.round(x) + (dir === 'west' ? 1 : 0), Math.round(y) + (dir === 'west' ? 0 : 1), zig); }
  const [hx, hy] = pts[0];
  blob(c, hx + (dir === 'west' ? -1.5 : 0), hy + (dir === 'south' ? 1.5 : dir === 'north' ? -1.5 : 0), 3, 2.4, scale);
  if (dir === 'west') { eye(c, Math.round(hx) - 2, Math.round(hy) - 1, eyeC); if (bite) path(c, [[Math.round(hx) - 5, Math.round(hy)], [Math.round(hx) - 7, Math.round(hy) - 1]], '#c03a3a'); }
  if (dir === 'south') { eye(c, Math.round(hx) - 2, Math.round(hy) + 1, eyeC); eye(c, Math.round(hx) + 2, Math.round(hy) + 1, eyeC); if (bite) path(c, [[Math.round(hx), Math.round(hy) + 4], [Math.round(hx), Math.round(hy) + 6]], '#c03a3a'); }
  if (dir === 'north' && bite) path(c, [[Math.round(hx), Math.round(hy) - 4], [Math.round(hx), Math.round(hy) - 6]], '#c03a3a');
});
