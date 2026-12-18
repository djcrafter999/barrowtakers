/**
 * The small creatures of the barrows and the Downs, drawn in code:
 * rat, crab, hound, marsh-hound, moth, Lid crawler and adder.
 *
 *   node art-scripts/creatures.mjs [out-folder]     (default data/art-out)
 *
 * Every sheet is 5 x 5 frames of 16 px drawn, saved at scale 2 (32 px
 * frames), in the layout content/sprites/bt-<name>.sprite.json reads:
 * rows south, west, east, north of [idle, step, step, attack, attack],
 * then a last row of [death, death]. Shapes are rows of letters, colours
 * live in each palette; every frame gets a one-pixel outline in OUTLINE.
 */
import { join } from 'node:path';
import { Canvas, mirror, scaleFor } from './lib/pixelkit.mjs';

const out = process.argv[2] ?? 'data/art-out';
const TILE = 32; // flagstone.config.ts tileSize
const S = 16; // the grid we draw on
const SCALE = scaleFor(TILE, S); // 2
const OUTLINE = '#1a1416';

// ---- helpers ---------------------------------------------------------------

/** A symmetric row from its left half (8 letters). */
const sym = (half) => half + [...half].reverse().join('');
/** Pad a list of rows to 16 rows, starting at row `top`. */
const at = (top, rows) => [...Array(top).fill('.'.repeat(S)), ...rows, ...Array(Math.max(0, S - top - rows.length)).fill('.'.repeat(S))];
/** Rows with every `letter` pixel moved by dx, dy (legs stepping). */
const shiftLetter = (rows, letter, dx, dy) => {
  const grid = rows.map((r) => [...r.padEnd(S, '.')]);
  const moved = [];
  grid.forEach((r, y) => r.forEach((c, x) => { if (c === letter) { moved.push([x + dx, y + dy]); r[x] = '.'; } }));
  for (const [x, y] of moved) if (grid[y]?.[x] === '.') grid[y][x] = letter;
  return grid.map((r) => r.join(''));
};
/** Lay `part` rows over `rows` from row `y` ('.' keeps what is under). */
const over = (rows, y, part) => rows.map((r, j) => {
  const p = part[j - y];
  return p === undefined ? r : [...r].map((c, i) => (p[i] && p[i] !== '.' ? p[i] : c)).join('');
});
const flipV = (rows) => [...rows].reverse();

/** One 16 x 16 frame from rows, moved by dx, dy, with extra points, then outlined. */
function frame(rows, palette, { dx = 0, dy = 0, points = [] } = {}) {
  const c = new Canvas(S, S);
  c.art(dx, dy, rows, palette);
  for (const [x, y, l] of points) c.set(x + dx, y + dy, palette[l]);
  const solid = (x, y) => c.get(x, y)[3] > 0;
  const edge = [];
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++)
      if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) edge.push([x, y]);
  for (const [x, y] of edge) c.set(x, y, OUTLINE);
  return c;
}

/** Grey a frame toward stone, and fade it (death). */
function ashen(c, fade) {
  for (let i = 0; i < c.data.length; i += 4) {
    if (c.data[i + 3] === 0) continue;
    const g = Math.round(0.3 * c.data[i] + 0.59 * c.data[i + 1] + 0.11 * c.data[i + 2]);
    c.data[i] = c.data[i + 1] = c.data[i + 2] = Math.round(g * 0.8 + 30);
    c.data[i + 3] = Math.round(255 * fade);
  }
  return c;
}

/**
 * A creature: palette and, per facing (south, west, north), three bodies
 * [idle, step, step] and the points its attack flashes. East mirrors west.
 */
function sheet(name, { palette, south, west, north }) {
  const facings = {
    south: { ...south, fwd: [0, 1] },
    west: { ...west, fwd: [-1, 0] },
    east: {
      bodies: west.bodies.map(mirror),
      bite: west.bite.map(([x, y, l]) => [S - 1 - x, y, l]),
      fwd: [1, 0],
    },
    north: { ...north, fwd: [0, -1] },
  };
  const c = new Canvas(S * 5, S * 5);
  ['south', 'west', 'east', 'north'].forEach((dir, row) => {
    const { bodies, bite, fwd } = facings[dir];
    const frames = [
      frame(bodies[0], palette),
      frame(bodies[1], palette),
      frame(bodies[2], palette),
      frame(bodies[0], palette, { dx: -fwd[0], dy: -fwd[1] }),
      frame(bodies[0], palette, { dx: fwd[0], dy: fwd[1], points: bite }),
    ];
    frames.forEach((f, i) => c.blit(f, 0, 0, S, S, i * S, row * S));
  });
  // Death: the west body on its back, then fading into the floor.
  const dead = flipV(west.bodies[0]);
  const low = dead.findIndex((r) => /[^.]/.test(r));
  const lying = at(S - (S - low) , dead.slice(low)).slice(0, S);
  c.blit(ashen(frame(lying, palette), 0.85), 0, 0, S, S, 0, 4 * S);
  c.blit(ashen(frame(at(2, lying.slice(0, S - 2)).slice(1), palette, { dy: 1 }), 0.45), 0, 0, S, S, S, 4 * S);
  c.save(join(out, `bt-${name}.png`), SCALE);
}

// ---- rat (mound rat) -------------------------------------------------------

const ratWest = at(8, [
  '.....d.d........',
  '....dbdbddd.....',
  '...bbbbbbbbbd...',
  '..ebbbbbgbbbbd..',
  '.nbbbbbbbbgbbbt.',
  '..bbbbbgbbbbbt..',
]);
const ratSouth = at(6, [
  sym('...dd...'),
  sym('...dbd..'),
  sym('....dbbb'),
  sym('....bebb'),
  sym('....bbbn'),
  sym('...dbbbb'),
  sym('...bbbgb'),
  sym('...dbbbb'),
]);
const ratNorth = at(6, [
  sym('...dd...'),
  sym('...dbd..'),
  sym('....dbbb'),
  sym('....bbbb'),
  sym('...dbbbb'),
  sym('...bbgbb'),
  sym('...dbbbb'),
  sym('....dbbt'),
]);
sheet('rat', {
  palette: { b: '#7b7066', d: '#53493f', g: '#9c9085', e: '#f0b848', n: '#c09088', t: '#a68276', w: '#efe6d2' },
  west: {
    bodies: [
      over(ratWest, 14, ['...dd...dd...t..', '...n....n.......']),
      over(ratWest, 14, ['..dd.....dd..t..', '..n.......n.....']),
      over(ratWest, 14, ['....dd.dd....t..', '....n..n........']),
    ],
    bite: [[1, 13, 'w'], [2, 13, 'w']],
  },
  south: {
    bodies: [
      over(ratSouth, 14, ['....n......n....']),
      over(ratSouth, 14, ['....n...........', '...........n....']),
      over(ratSouth, 14, ['...........n....', '....n...........']),
    ],
    bite: [[7, 11, 'w'], [8, 11, 'w']],
  },
  north: {
    bodies: [
      over(ratNorth, 14, ['....n..t...n....', '........t.......']),
      over(ratNorth, 14, ['....n..t........', '........t..n....']),
      over(ratNorth, 14, ['.......t...n....', '....n...t.......']),
    ],
    bite: [[5, 5, 'w'], [10, 5, 'w']],
  },
});

// ---- crab (shore crab) -----------------------------------------------------

const crabSouth = at(5, [
  sym('..cc....'),
  sym('.cbbc...'),
  sym('.cbbc...'),
  sym('..cc..e.'),
  sym('....dbbb'),
  sym('.llldbgb'),
  sym('l...dbbb'),
  sym('.llldbbb'),
  sym('l...dbbb'),
  sym('.....ddd'),
]);
const crabWest = at(7, [
  '..cc............',
  '.cbbc.e.e.......',
  '.cbbcdbbbbbd....',
  '..ccdbbgbbbbd...',
  '....dbbbbbbbd...',
  '.....dbbbbbd....',
  '.....l..l..l....',
  '....l..l..l.....',
]);
const crabNorth = crabSouth.map((r) => r.replaceAll('e', '.'));
sheet('crab', {
  palette: { b: '#7a6a4e', d: '#4e4434', g: '#a08c64', c: '#a8603e', l: '#5e5040', e: '#f2c858', w: '#efe6d2' },
  west: {
    bodies: [crabWest, shiftLetter(crabWest, 'l', -1, 0), shiftLetter(crabWest, 'l', 1, 0)],
    bite: [[0, 8, 'w'], [0, 9, 'w']],
  },
  south: {
    bodies: [crabSouth, shiftLetter(crabSouth, 'l', 0, 1), shiftLetter(crabSouth, 'l', 0, -1)],
    bite: [[3, 6, 'w'], [12, 6, 'w']],
  },
  north: {
    bodies: [crabNorth, shiftLetter(crabNorth, 'l', 0, 1), shiftLetter(crabNorth, 'l', 0, -1)],
    bite: [[3, 4, 'w'], [12, 4, 'w']],
  },
});

// ---- hounds (barrow hound, marsh-hound): one shape, two palettes ---------------

const houndWest = at(4, [
  '...d............',
  '..ddb...........',
  '.dbbbd..........',
  '.bebbbd.........',
  'nbbbbbbdddddd...',
  '...bbbbbbbbbbbt.',
  '....bbbbbgbbbb.t',
  '....dbbbbbbbbd..',
]);
const houndSouth = at(3, [
  sym('....d...'),
  sym('....dd..'),
  sym('....dbbb'),
  sym('....bebb'),
  sym('.....bbb'),
  sym('.....bbn'),
  sym('....dbbb'),
  sym('....dbgb'),
  sym('....dbbb'),
]);
const houndNorth = at(3, [
  sym('....d...'),
  sym('....dd..'),
  sym('....dbbb'),
  sym('....dbbb'),
  sym('....dddd'),
  sym('...dbbbb'),
  sym('...dbbgb'),
  sym('...dbbbt'),
  sym('....dbbb'),
]);
const hound = {
  west: {
    bodies: [
      over(houndWest, 12, ['....bd....bd....', '....bd....bd....', '....bd....bd....', '....nn....nn....']),
      over(houndWest, 12, ['....bd....bd....', '...bd......bd...', '...d........d...', '..nn........nn..']),
      over(houndWest, 12, ['....bd....bd....', '.....bd..bd.....', '......d..d......', '......nn.nn.....']),
    ],
    bite: [[0, 9, 'w'], [1, 9, 'w'], [2, 9, 'w']],
  },
  south: {
    bodies: [
      over(houndSouth, 12, ['.....bd..db.....', '.....bd..db.....', '.....bd..db.....', '.....nn..nn.....']),
      over(houndSouth, 12, ['.....bd..db.....', '.....bd..db.....', '.....nn..db.....', '.........nn.....']),
      over(houndSouth, 12, ['.....bd..db.....', '.....bd..db.....', '.....bd..nn.....', '.....nn.........']),
    ],
    bite: [[6, 9, 'w'], [7, 9, 'w'], [8, 9, 'w'], [9, 9, 'w']],
  },
  north: {
    bodies: [
      over(houndNorth, 12, ['....bd....db....', '....bd....db....', '....nn....nn....']),
      over(houndNorth, 12, ['....bd....db....', '....nn....db....', '..........nn....']),
      over(houndNorth, 12, ['....bd....db....', '....bd....nn....', '....nn..........']),
    ],
    bite: [[5, 2, 'w'], [10, 2, 'w']],
  },
};
sheet('hound', {
  palette: { b: '#7a4a30', d: '#4c2c1e', g: '#9c6446', n: '#2c1c16', e: '#f29a3c', t: '#6a3e28', w: '#efe6d2' },
  ...hound,
});
sheet('marsh_hound', {
  palette: { b: '#5c6844', d: '#38422e', g: '#7c885a', n: '#24281c', e: '#dfe676', t: '#4c5838', w: '#efe6d2' },
  ...hound,
});

// ---- moth (ash moth): flies, so its "steps" are wingbeats ------------------

const mothSouthOpen = at(3, [
  sym('.....d..'),
  sym('......d.'),
  sym('.......e'),
  sym('..www..b'),
  sym('.wwgww.b'),
  sym('.wgwwwdb'),
  sym('..wwwwdb'),
  sym('...wwwdb'),
  sym('..wwww.b'),
  sym('..www..b'),
]);
const mothSouthUp = at(2, [
  sym('.....d..'),
  sym('......d.'),
  sym('...ww..e'),
  sym('..wgww.b'),
  sym('..wwwwdb'),
  sym('...wwwdb'),
  sym('....wwdb'),
  sym('.....w.b'),
  sym('....ww.b'),
  sym('.......b'),
]);
const mothWestOpen = at(3, [
  '..d.............',
  '...d..wwww......',
  '...e.wwgwww.....',
  '..bbbwwwwwww....',
  '...bbbbbbbbb....',
  '......wwwwbbb...',
  '.....wwwww......',
  '......www.......',
]);
const mothWestUp = at(1, [
  '.......ww.......',
  '......wgww......',
  '..d...wwwww.....',
  '...d..wwgww.....',
  '...e..wwwww.....',
  '..bbbbwwwwb.....',
  '...bbbbbbbbb....',
  '..........bbb...',
]);
const noEyes = (rows) => rows.map((r) => r.replaceAll('e', 'b'));
sheet('moth', {
  palette: { b: '#625a52', d: '#3e3834', g: '#dcd4c0', w: '#ada595', e: '#ff9a3a' },
  west: { bodies: [mothWestOpen, mothWestUp, mothWestOpen], bite: [[1, 6, 'e'], [2, 7, 'e']] },
  south: { bodies: [mothSouthOpen, mothSouthUp, mothSouthOpen], bite: [[5, 6, 'e'], [10, 6, 'e']] },
  north: { bodies: [noEyes(mothSouthOpen), noEyes(mothSouthUp), noEyes(mothSouthOpen)], bite: [[5, 4, 'e'], [10, 4, 'e']] },
});

// ---- Lid crawler: black and old gold, many legs ----------------------------

const crawlerWest = at(9, [
  '..dbbdbbdbbdbb..',
  '.mbbgbbgbbgbbgd.',
  'mebbbbbbbbbbbbd.',
  '..dbbdbbdbbdbb..',
  '..l.l.l.l.l.l...',
  '.l.l.l.l.l.l....',
]);
const crawlerSouth = at(2, [
  sym('.......d'),
  sym('....l.db'),
  sym('.....lbg'),
  sym('....l.db'),
  sym('.....lbg'),
  sym('....l.db'),
  sym('.....lbg'),
  sym('....l.db'),
  sym('.....lbg'),
  sym('......bb'),
  sym('......eb'),
  sym('.....m..'),
  sym('......m.'),
]);
const crawlerNorth = flipV(crawlerSouth.slice(0, 15)).concat(['.'.repeat(S)]).map((r) => r.replaceAll('e', 'b'));
sheet('lid_crawler', {
  palette: { b: '#2c2826', d: '#161312', g: '#6a5634', e: '#f0c850', l: '#8e7444', m: '#d4ac4c', w: '#f4e6b0' },
  west: {
    bodies: [crawlerWest, shiftLetter(crawlerWest, 'l', 1, 0), shiftLetter(crawlerWest, 'l', -1, 0)],
    bite: [[0, 10, 'w'], [0, 12, 'w']],
  },
  south: {
    bodies: [crawlerSouth, shiftLetter(crawlerSouth, 'l', 0, 1), shiftLetter(crawlerSouth, 'l', 0, -1)],
    bite: [[6, 15, 'w'], [9, 15, 'w']],
  },
  north: {
    bodies: [crawlerNorth, shiftLetter(crawlerNorth, 'l', 0, 1), shiftLetter(crawlerNorth, 'l', 0, -1)],
    bite: [[6, 1, 'w'], [9, 1, 'w']],
  },
});

// ---- adder: a body laid along a wave, so slithering is a phase shift ---------

/** Snake rows: a 2 px body along a wave, head first ('h'), along x (west) or y. */
function snake(axis, phase, headFirst) {
  const g = Array.from({ length: S }, () => [...'.'.repeat(S)]);
  const put = (x, y, l) => { if (g[y]?.[x] === '.' || (g[y]?.[x] !== undefined && l === 'h')) g[y][x] = l; };
  const len = 12;
  let prev = null;
  for (let i = 0; i < len; i++) {
    const wave = Math.round(1.5 * Math.sin((i + phase) * 0.8));
    const along = headFirst ? 2 + i : 13 - i;
    const thin = i >= len - 2;
    const zig = (i + wave) % 2 === 0 ? 'z' : 'b';
    const from = prev ?? wave;
    for (let w = Math.min(from, wave); w <= Math.max(from, wave); w++) {
      const l = i === 0 ? 'h' : zig;
      if (axis === 'x') { put(along, 11 + w, l); if (!thin) put(along, 12 + w, i === 0 ? 'h' : 'g'); }
      else { put(7 + w, along, l); if (!thin) put(8 + w, along, i === 0 ? 'h' : 'g'); }
    }
    prev = wave;
  }
  return g.map((r) => r.join(''));
}
function adderFacing(axis, headFirst, head, eyes) {
  return [0, 1.7, 3.4].map((p) => {
    const rows = snake(axis, p, headFirst);
    // The head: a broad diamond around the first body pixel, with eyes.
    const grid = rows.map((r) => [...r]);
    let hx = 0;
    let hy = 0;
    grid.forEach((r, y) => r.forEach((c, x) => { if (c === 'h' && !(hx || hy)) { hx = x; hy = y; } }));
    for (const [dx, dy] of head) if (grid[hy + dy]?.[hx + dx] !== undefined) grid[hy + dy][hx + dx] = 'h';
    for (const [dx, dy] of eyes) if (grid[hy + dy]?.[hx + dx] !== undefined) grid[hy + dy][hx + dx] = 'e';
    return grid.map((r) => r.join(''));
  });
}
const adderWest = adderFacing('x', true, [[-1, 0], [-1, 1], [0, -1], [1, -1], [0, 2], [1, 2], [1, 0], [1, 1], [-2, 0], [-2, 1]], [[-1, 0]]);
const adderSouth = adderFacing('y', false, [[0, 1], [1, 1], [-1, 0], [2, 0], [-1, -1], [2, -1], [0, 2], [1, 2]], [[-1, 0], [2, 0]]);
const adderNorth = adderFacing('y', true, [[0, -1], [1, -1], [-1, 0], [2, 0], [-1, 1], [2, 1], [0, -2], [1, -2]], []);
const tongue = (rows) => {
  let hx = 99;
  let hy = 0;
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === 'h' && x < hx) { hx = x; hy = y; } }));
  return [[hx - 1, hy, 'r'], [hx - 2, hy - 1, 'r'], [hx - 2, hy + 1, 'r']];
};
const lowest = (rows) => {
  let best = [0, 0];
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === 'h') best = [x, y]; }));
  return best;
};
const highest = (rows) => {
  for (let y = 0; y < S; y++) { const x = rows[y].indexOf('h'); if (x >= 0) return [x, y]; }
  return [0, 0];
};
const [sx, sy] = lowest(adderSouth[0]);
const [nx, ny] = highest(adderNorth[0]);
sheet('adder', {
  palette: { b: '#7c7448', z: '#2e2a1c', g: '#a89c66', h: '#6a6240', e: '#e8503a', r: '#c03a3a' },
  west: { bodies: adderWest, bite: tongue(adderWest[0]) },
  south: { bodies: adderSouth, bite: [[sx, sy + 1, 'r'], [sx - 1, sy + 2, 'r'], [sx + 1, sy + 2, 'r']] },
  north: { bodies: adderNorth, bite: [[nx, ny - 1, 'r'], [nx - 1, ny - 2, 'r'], [nx + 1, ny - 2, 'r']] },
});
