import { randomFrom } from '../sim/math.ts';

// Pixel art, written as grids of palette characters or built by small
// generators. Normals are derived from the silhouette, so that the side of a
// sprite facing a flame catches its light.

const PALETTE: Record<string, string> = {
  '0': '#0b0a10', '1': '#1a1620',
  s: '#c98e6b', S: '#8f5a44', k: '#2b2320',                 // skin, hair
  r: '#8c2f2b', R: '#5c1f24', q: '#b8473a',                 // Bearer's cloak
  w: '#6b4a2e', W: '#45301f', v: '#8d6a42',                 // wood, leather
  m: '#8b8f9a', M: '#565b68', n: '#c3c7cf',                 // iron
  t: '#57606e', T: '#363c49', u: '#7a8491',                 // grey cloth
  g: '#4f6b45', G: '#32462f', h: '#6f8c5a',                 // green cloth
  b: '#d9d2bd', B: '#a39c88',                               // bone, sackcloth
  x: '#17121f', X: '#0d0a14', y: '#2a2138', z: '#3a2e4d',   // Shade body
  p: '#6a6772', P: '#45434d', i: '#8a8793',                 // stone
  f: '#2f3d2c', F: '#1e2a20', l: '#46573a',                 // foliage
  d: '#4a3a2c', D: '#33281f', a: '#4d5a34', A: '#36402a', j: '#7a7a48', // soil, grass
  e: '#e6e0ff', E: '#ff5a40', Y: '#ffe27a',                 // Shade eyes (glow)
  o: '#ff8a2a', O: '#ffd866', c: '#7fd0ff',                 // embers, rune (glow)
};
const GLOW: Record<string, number> = { e: 255, E: 255, Y: 255, o: 190, O: 255, c: 230 };
const INDEX: Record<string, number> = {};
export const RED = [0], GREEN = [0], BLUE = [0], GLOWS = [0];
Object.keys(PALETTE).forEach((ch, i) => {
  const n = parseInt(PALETTE[ch].slice(1), 16);
  INDEX[ch] = i + 1;
  RED.push(n >> 16);
  GREEN.push((n >> 8) & 255);
  BLUE.push(n & 255);
  GLOWS.push(GLOW[ch] ?? 0);
});
export const colourOf = (ch: string): number => INDEX[ch];

/** Integer hash to 0..1, for texture that must not change between frames. */
export function hash2(x: number, y: number): number {
  let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export interface Point { x: number; y: number }
export interface Sprite {
  w: number;
  h: number;
  anchor: number; // the column that stands on the sprite's position
  index: Uint8Array;
  nx: Int8Array;
  ny: Int8Array;
  flame: Point; // where fire burns on this sprite, if it does
}

interface SpriteOptions { anchor?: number; flame?: Point }
function sprite(rows: string[], options: SpriteOptions = {}): Sprite {
  const h = rows.length, w = Math.max(...rows.map((r) => r.length));
  const index = new Uint8Array(w * h), nx = new Int8Array(w * h), ny = new Int8Array(w * h);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.') continue;
      if (!INDEX[ch]) throw new Error(`unknown palette character "${ch}"`);
      index[y * w + x] = INDEX[ch];
    }
  });
  const R = 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!index[y * w + x]) continue;
    let vx = 0, vy = 0;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      if (!dx && !dy) continue;
      const X = x + dx, Y = y + dy;
      if (X < 0 || Y < 0 || X >= w || Y >= h || !index[Y * w + X]) {
        const l = dx * dx + dy * dy;
        vx += dx / l;
        vy += dy / l;
      }
    }
    const l = Math.hypot(vx, vy);
    if (l > 0.001) {
      const s = (Math.min(1, l / 3) * 0.9) / l;
      nx[y * w + x] = Math.round(vx * s * 127);
      ny[y * w + x] = Math.round(vy * s * 127);
    }
  }
  return { w, h, index, nx, ny, anchor: options.anchor ?? w / 2, flame: options.flame ?? { x: w / 2, y: 0 } };
}

/** A tiny drawing API for sprites that are easier to build than to type. */
class Grid {
  readonly w: number;
  readonly h: number;
  private readonly cells: string[];
  constructor(w: number, h: number) { this.w = w; this.h = h; this.cells = new Array(w * h).fill('.'); }
  set(x: number, y: number, ch: string): void {
    x = Math.round(x); y = Math.round(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.cells[y * this.w + x] = ch;
  }
  get(x: number, y: number): string { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.cells[y * this.w + x] : '.'; }
  rect(x: number, y: number, w: number, h: number, ch: string): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, ch);
  }
  line(x0: number, y0: number, x1: number, y1: number, ch: string, thick = 1): void {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
      this.rect(Math.round(x - (thick - 1) / 2), Math.round(y), thick, 1, ch);
    }
  }
  disc(cx: number, cy: number, r: number, ch: string): void {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) this.set(x, y, ch);
    }
  }
  ring(cx: number, cy: number, r: number, thick: number, ch: string): void {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d <= r + 0.3 && d >= r - thick + 0.3) this.set(x, y, ch);
    }
  }
  outline(ch: string): void {
    const add: Array<[number, number]> = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.get(x, y) !== '.') continue;
      if ([[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => this.get(x + dx, y + dy) !== '.')) add.push([x, y]);
    }
    for (const [x, y] of add) this.set(x, y, ch);
  }
  rows(): string[] {
    return Array.from({ length: this.h }, (_, y) => this.cells.slice(y * this.w, (y + 1) * this.w).join(''));
  }
}

/** Replaces the bottom rows of a sprite: one body, several leg positions. */
const withLegs = (rows: string[], legs: string[]): string[] => [...rows.slice(0, rows.length - legs.length), ...legs];

// ---------------------------------------------------------------- people

const BEARER = [
  '..............W...',
  '.............0W0..',
  '.............0v0..',
  '.....0000....0w0..',
  '....0RRRR0...0w0..',
  '...0RRrrrR0..0w0..',
  '...0RrrsssS0.0w0..',
  '...0RrssksS0.0w0..',
  '...0RRrsssS00sw0..',
  '...0RRRrSS0rrs00..',
  '..0RRrrrrrrrr00...',
  '..0RrrqrrrrR00....',
  '..0RrrqrrrR0......',
  '..0RrrrqrrR0......',
  '.0RRrrrqrrR0......',
  '.0RrrrrrrrR0......',
  '.0RrwwwwwrR0......',
  '.0RrrrrrrrR0......',
  '.0RRrrrrrrR0......',
  '.0RRrrrrrRR0......',
  '..0RRrrrRRR0......',
  '..0RRRRRRR0.......',
  '...0TT00TT0.......',
  '...0TT0.0TT0......',
  '...0TT0.0TT0......',
  '...0WW0.0WW0......',
  '...0WWW0.0WWW0....',
];

const GUARD = [
  '............n...',
  '............n...',
  '...........0m0..',
  '....0000...0W0..',
  '...0mnnm0..0W0..',
  '..0MmnnmM0.0W0..',
  '..0MmmmmM0.0W0..',
  '..0MssssS0.0W0..',
  '..0MsskS00.0W0..',
  '...0sssS0..0W0..',
  '..00tttt00.0W0..',
  '.0TttuttT0ssW0..',
  '.0Tttut0mm0sW0..',
  '.0Ttttt0mnmm0W0.',
  '.0Tttt0mnnmM0W0.',
  '.0Tttt0mnmmM0W0.',
  '.0TTtt0mmmmM0W0.',
  '..0Ttt0MmmMM0W0.',
  '..0TTtt0MMM00W0.',
  '..0TT0tt000.0W0.',
  '..0TT00TT0..0W0.',
  '..0TT0.0TT0.0W0.',
  '..0WW0.0WW0.0W0.',
  '..0WWW0.0WWW0W0.',
];

const SLINGER = [
  '.p............',
  '.pW...0000....',
  '...W.0GggG0...',
  '...W0GghhgG0..',
  '....WGgsssS0..',
  '....0GgsskS0..',
  '....0sGsssS0..',
  '...0sgGggg00..',
  '...0ggghggG0..',
  '...0Ggghggg0s0',
  '...0GgghgggsS0',
  '...0Ggggggg00.',
  '...0GgwwwgG0..',
  '...0GggggGG0..',
  '....0GgggG0...',
  '....0TTtTT0...',
  '....0TT0TT0...',
  '....0TT0TT0...',
  '....0TT0TT0...',
  '....0WW0WW0...',
  '....0WW0WWW0..',
];

const PROWLER = [
  '.........XXXX.....',
  '.......XXxxxxX....',
  '......XxxyyxxxX...',
  '.....XxxyxxxexX...',
  '.....XxyxxxxxxX...',
  '....XxxyxxxxxX....',
  '...XxxyyxxxXX.....',
  '..XxxyxxxxxxXXX...',
  '..XxyxxxxXxxxxxX..',
  '.XxxyxxxxX.XXxxxX.',
  '.XxyxxxxX....XXxX.',
  '.XxxxxxxX......XxX',
  '.XxxxxxxX......X.X',
  '..XxxxxxX.........',
  '..XxxXxxxX........',
  '..XxX.XxxX........',
  '.XxxX..XxX........',
  '.XxX...XxxX.......',
  'XXXX...XXXXX......',
];

const THIEF = [
  '.....XXXX...',
  '....XxxxxX..',
  '...XxxyxYxX.',
  '...XxxxxxxX.',
  '....XxxxXX..',
  '..XXxxyxX...',
  '.XxxxyxxxXX.',
  'XxXxxxxxXxxX',
  'X.XxxxxxX.XX',
  '..XxxxxxX...',
  '..XxXXxxX...',
  '.XxX..XxX...',
  'XxX....XxX..',
  'XX.....XXX..',
];

const BRUTE = [
  '.............XXXXX........',
  '...........XXxxxxxXX......',
  '..........XxxxyyxxxxX.....',
  '.......XXXXxxyxExxExX.....',
  '.....XXxxxxxxyxxxxxxXX....',
  '....XxxxyyyxxxxxxxxxxxXX..',
  '...XxxyyyxxxxxxxxxxxxxxxX.',
  '..XxxyyxxxxxxxxxxxxxxxxxxX',
  '..XxyyxxxxxxxxxxxxxxxxxxxX',
  '.XxxyxxxxxxxxxxxxxxXxxxxxX',
  '.XxxyxxxxxxxxxxxxxxXxxxxxX',
  '.XxxyxxxXxxxxxxxxxxXXxxxxX',
  '.XxxxxxxXxxxxxxxxxxX.XxxxX',
  '.XxxxxxXXxxxyxxxxxxX.XxxxX',
  '.XxxxxxX.XxxyxxxxxX..XxxxX',
  '.XxxxxxX.XxxyxxxxxX..XxxxX',
  '.XxxxxxX.XxxxxxxxxX..XxxxX',
  '.XxxxxX..XxxxxxxxxX..XxxxX',
  '.XxxxxX..XxxxxxxxxX..XxxxX',
  '.XxxxxX..XxxxXxxxxX.XxxxxX',
  '.XxxxxX..XxxxXXxxxX.XxxxxX',
  'XxxxxxX..XxxxX.XxxxXXxxXxX',
  'XxxXxxX..XxxxX.XxxxX.XX.XX',
  'XxX.XxX..XxxxX.XxxxX......',
  'XX..XX...XxxxX.XxxxX......',
  '.........XxxxX.XxxxX......',
  '........XxxxxX.XxxxxX.....',
  '.......XxxxxxX.XxxxxxX....',
  '.......XXXXXXX.XXXXXXX....',
];

const BEARER_WIDE = [
  '...0TTT0TT0.......',
  '..0TT0..0TT0......',
  '..0TT0...0TT0.....',
  '.0WW0....0WW0.....',
  '.0WWW0...0WWW0....',
];
const BEARER_CLOSE = [
  '....0TTTT0........',
  '....0TTTT0........',
  '....0TT0T0........',
  '....0WWWW0........',
  '....0WWWWW0.......',
];
const BEARER_STRIKE = [
  '.....0000.................',
  '....0RRRR0................',
  '...0RRrrrR0...............',
  '...0RrrsssS0..............',
  '...0RrssksS0..............',
  '...0RrrsssS0..............',
  '...0RRRrSS00000...........',
  '..0RRrrrrrrrrss000000.....',
  '..0RrrqrrrrrrsswwwwvW0....',
  '..0RrrqrrrR0000000000.....',
  '..0RrrrqrrR0..............',
  '.0RRrrrqrrR0..............',
  '.0RrrrrrrrR0..............',
  '.0RrwwwwwrR0..............',
  '.0RrrrrrrrR0..............',
  '.0RRrrrrrrR0..............',
  '.0RRrrrrrRR0..............',
  '..0RRrrrRRR0..............',
  '..0RRRRRRR0...............',
  ...BEARER_WIDE,
];
const BEARER_FALLEN = [
  '.......000..............',
  '....0RRRRR00000000......',
  '..0sSRrrrrrrrrrRRTT0....',
  '.0sssRRrrrqqrrrRRTTWW0..',
  '.0kSSRRRRRRRRRRRRTTWWW0.',
];
const GUARD_CLOSE = ['...0TTTT0...0W0.', '...0TTTT0...0W0.', '...0WWWW0...0W0.', '...0WWWWW0..0W0.'];
const SLINGER_WIDE = ['...0TT0.0TT0..', '...0TT0.0TT0..', '..0WW0..0WW0..', '..0WW0..0WWW0.'];
const PROWLER_CLOSE = [
  '..XxxxxxxX........', '...XxxXxxX........', '...XxxXxX.........', '...XxXXxX.........', '..XXXXXXXX........',
];
const THIEF_CLOSE = ['...XxxxxX...', '...XxxXxX...', '....XxXxX...', '....XXXXX...'];
const BRUTE_CLOSE = [
  'XX..XX...XxxxxXXxxxX......', '.........XxxxxXxxxxX......', '.........XxxxxXxxxxX......',
  '........XxxxxxXxxxxX......', '........XXXXXXXXXXXX......',
];

// ---------------------------------------------------------------- the Cart

const WHEEL_FRAMES = 3;
function makeCart(frame: number): Sprite {
  const w = 48, h = 38, g = new Grid(w, h), by = h - 19, cx = 24;
  // bed
  g.rect(8, by, 32, 7, 'w'); g.rect(8, by, 32, 1, 'v'); g.rect(8, by + 6, 32, 1, 'W');
  for (let x = 13; x < 40; x += 5) g.rect(x, by + 1, 1, 5, 'W');
  g.rect(8, by, 1, 7, 'M'); g.rect(39, by, 1, 7, 'M'); g.rect(cx - 1, by, 2, 7, 'M');
  // cargo
  g.rect(9, by - 4, 6, 4, 'B'); g.rect(10, by - 5, 4, 1, 'b'); g.rect(9, by - 1, 6, 1, 'T'); g.set(12, by - 5, 'w');
  g.rect(33, by - 5, 6, 5, 'w'); g.rect(33, by - 5, 6, 1, 'v'); g.rect(35, by - 4, 1, 4, 'W'); g.rect(33, by - 1, 6, 1, 'W');
  // brazier: stand and bowl
  g.line(cx - 1, by - 6, cx - 6, by - 1, 'M'); g.line(cx, by - 6, cx + 5, by - 1, 'M'); g.rect(cx - 1, by - 6, 2, 6, 'M');
  [20, 18, 16, 12].forEach((bowl, i) => g.rect(cx - bowl / 2, by - 10 + i, bowl, 1, i === 0 ? 'm' : 'M'));
  g.rect(cx - 7, by - 9, 2, 1, 'm'); g.set(cx - 6, by - 8, 'm'); g.rect(cx + 4, by - 9, 3, 1, '1');
  for (let x = cx - 9; x < cx + 9; x++) g.set(x, by - 11, (x * 7 + 3) % 3 ? 'o' : 'O');
  // tongue
  g.line(40, by + 5, 46, h - 2, 'W', 2);
  // wheels: the spokes repeat every 45 degrees
  for (const wx of [14, 33]) {
    const wy = h - 9;
    g.ring(wx, wy, 7.5, 2, 'w'); g.ring(wx, wy, 7.5, 1, 'W');
    for (let k = 0; k < 4; k++) {
      const a = ((k + frame / WHEEL_FRAMES) * Math.PI) / 4, dx = Math.cos(a) * 5.7, dy = Math.sin(a) * 5.7;
      g.line(wx - dx, wy - dy, wx + dx, wy + dy, 'W');
    }
    g.disc(wx, wy, 1.5, 'M'); g.set(wx, wy, 'n');
  }
  g.outline('0');
  return sprite(g.rows(), { flame: { x: cx - 0.5, y: by - 11 } });
}

// ---------------------------------------------------------------- along the Road

function makeDeadTree(seed: number, w: number, h: number): Sprite {
  const g = new Grid(w, h), r = randomFrom(seed);
  (function branch(x: number, y: number, ang: number, len: number, th: number): void {
    for (let i = 0; i < len; i++) {
      g.rect(Math.round(x - th / 2), Math.round(y), Math.max(1, Math.round(th)), 1, 'W');
      x += Math.cos(ang); y += Math.sin(ang);
      ang += (r() - 0.5) * 0.22;
      if (th > 1.2 && i > len * 0.3 && r() < 0.07) branch(x, y, ang + (r() < 0.5 ? -1 : 1) * (0.6 + r() * 0.5), len * 0.45, th * 0.5);
    }
    if (th > 0.9 && len > 5) {
      branch(x, y, ang - 0.45 - r() * 0.4, len * 0.62, th * 0.62);
      branch(x, y, ang + 0.45 + r() * 0.4, len * 0.62, th * 0.62);
    }
  })(w / 2, h - 1, -Math.PI / 2 + (r() - 0.5) * 0.2, h * 0.36, 4.2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { // bark: light edge, dark core
    if (g.get(x, y) !== 'W') continue;
    if (g.get(x - 1, y) === '.') g.set(x, y, 'w'); else if (g.get(x + 1, y) === '.' && g.get(x - 1, y) !== 'w') g.set(x, y, '1');
  }
  return sprite(g.rows());
}
function makePine(seed: number, w: number, h: number): Sprite {
  const g = new Grid(w, h), cx = (w - 1) / 2;
  g.rect(Math.round(cx), h - 10, 1, 10, 'W');
  let y = 0; const tiers = Math.floor(h / 6);
  for (let t = 0; t < tiers; t++) {
    const th = 7, tw = 2 + (t + 1) * (w - 3) / tiers;
    for (let j = 0; j < th && y + j < h - 3; j++) {
      const half = (tw / 2) * (j + 1) / th;
      for (let x = Math.ceil(cx - half); x <= cx + half; x++) g.set(x, y + j, (hash2(x + seed, y + j) < 0.3) ? 'f' : (x < cx - half * 0.3 ? 'f' : 'F'));
    }
    y += 5;
  }
  return sprite(g.rows());
}
function makeBush(seed: number, w: number, h: number): Sprite {
  const g = new Grid(w, h), r = randomFrom(seed);
  for (let i = 0; i < 9; i++) { const rad = 2.5 + r() * 3.2; g.disc(rad + r() * (w - 2 * rad - 1), h - rad * (0.6 + r() * 0.7), rad, 'F'); }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (g.get(x, y) === 'F') { const k = hash2(x * 3 + seed, y * 5); if (g.get(x, y - 1) === '.' || k < 0.18) g.set(x, y, k < 0.5 ? 'l' : 'f'); else if (k > 0.8) g.set(x, y, 'f'); }
  return sprite(g.rows());
}
function makeRock(seed: number, w: number, h: number): Sprite {
  const g = new Grid(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x - (w - 1) / 2) / (w / 2), v = (h - 1 - y) / h, edge = u * u + v * v * 0.95 + (hash2(x + seed, y) - 0.5) * 0.12;
    if (edge < 1) g.set(x, y, v > 0.62 - u * 0.3 ? 'i' : (u > 0.35 || v < 0.2) ? 'P' : 'p');
  }
  return sprite(g.rows());
}
function makeBarricade(): Sprite {
  const w = 18, h = 16, g = new Grid(w, h);
  g.line(2, h - 1, 13, 1, 'w', 2); g.line(6, h - 1, 16, 4, 'W', 2); g.line(10, h - 1, 5, 3, 'w', 2);
  g.line(1, h - 6, 15, h - 8, 'W', 2);
  g.set(13, 0, 'v'); g.set(17, 3, 'v'); g.set(5, 2, 'v'); g.set(14, 1, 'v');
  g.outline('0');
  return sprite(g.rows());
}
function makeWoodpile(): Sprite {
  const g = new Grid(22, 12);
  for (const [x, y] of [[4, 8], [10, 8], [16, 8], [7, 4], [13, 4]]) { g.disc(x, y, 2.6, 'w'); g.disc(x, y, 1.2, 'v'); g.set(x, y, 'W'); }
  g.outline('0');
  return sprite(g.rows());
}
function makeHouse(seed: number, w: number, h: number, lit: boolean): Sprite {
  const g = new Grid(w, h), roof = Math.round(h * 0.45);
  for (let y = 0; y < roof; y++) {
    const half = ((y + 1) / roof) * (w / 2);
    for (let x = Math.ceil(w / 2 - half); x < w / 2 + half; x++) g.set(x, y, hash2(x + seed, y >> 1) < 0.3 ? 'w' : 'W');
  }
  for (let y = roof; y < h; y++) for (let x = 3; x < w - 3; x++) g.set(x, y, hash2((x >> 2) + seed, y >> 1) < 0.35 ? 'P' : 'p');
  for (const x of [3, w - 5, Math.round(w / 2) - 1]) g.rect(x, roof, 2, h - roof, 'W');
  g.rect(3, roof, w - 6, 1, 'W');
  const windowAt = (x: number): void => {
    g.rect(x - 1, roof + 4, 7, 7, 'W');
    g.rect(x, roof + 5, 5, 5, lit ? 'O' : '1');
    g.rect(x + 2, roof + 5, 1, 5, 'W');
  };
  windowAt(Math.round(w * 0.2));
  const door = Math.round(w * 0.62);
  g.rect(door, h - 13, 8, 13, 'W'); g.rect(door + 1, h - 12, 6, 12, lit ? 'o' : '0');
  g.outline('0');
  return sprite(g.rows());
}
function makeBeacon(): Sprite { // the Village's dead brazier, relit on arrival
  const g = new Grid(20, 34);
  g.rect(8, 8, 4, 26, 'p'); g.rect(8, 8, 1, 26, 'i'); g.rect(11, 8, 1, 26, 'P'); g.rect(5, 30, 10, 4, 'p'); g.rect(5, 30, 10, 1, 'i');
  [16, 14, 12, 8].forEach((bowl, i) => g.rect(10 - bowl / 2, 4 + i, bowl, 1, i === 0 ? 'm' : 'M'));
  g.outline('0');
  return sprite(g.rows(), { flame: { x: 10, y: 4 } });
}

// ---------------------------------------------------------------- everything, by name

const BEARER_AT = { anchor: 6.5, flame: { x: 14, y: 0 } };
export const SPRITES = {
  bearer: [sprite(BEARER, BEARER_AT)],
  bearerWalk: [sprite(withLegs(BEARER, BEARER_WIDE), BEARER_AT), sprite(withLegs(BEARER, BEARER_CLOSE), BEARER_AT)],
  bearerStrike: [sprite(BEARER_STRIKE, { anchor: 6.5, flame: { x: 20.5, y: 9 } })],
  bearerFallen: [sprite(BEARER_FALLEN)],
  guard: [sprite(GUARD), sprite(withLegs(GUARD, GUARD_CLOSE))],
  slinger: [sprite(SLINGER), sprite(withLegs(SLINGER, SLINGER_WIDE))],
  prowler: [sprite(PROWLER), sprite(withLegs(PROWLER, PROWLER_CLOSE))],
  thief: [sprite(THIEF), sprite(withLegs(THIEF, THIEF_CLOSE))],
  brute: [sprite(BRUTE), sprite(withLegs(BRUTE, BRUTE_CLOSE))],
  cart: Array.from({ length: WHEEL_FRAMES }, (_, i) => makeCart(i)),
  ember: [sprite(['.O.', 'oOo'])],
  hoard: [sprite(['..O..', '.OOO.', 'oOOOo'])],
  eyes: [sprite(['e.e'])],
  pebble: [sprite(['ii', 'ip'])],
  marker: [sprite(['O...O', '.O.O.', '..O..'])],
  moon: [sprite(['..ee...', '.ee....', 'eee....', 'eee...e', 'eeeeeee', '.eeeee.', '..eee..'])],
  lantern: [sprite(['.M.', 'McM', 'McM', 'MMM'], { flame: { x: 1, y: 1 } })],
  wood: [makeWoodpile()],
  barricade: [makeBarricade()],
  trees: [makeDeadTree(11, 46, 62), makeDeadTree(29, 40, 50), makeDeadTree(5, 34, 40)],
  pines: [makePine(3, 17, 40), makePine(8, 13, 30)],
  bushes: [makeBush(4, 20, 10), makeBush(17, 14, 8)],
  rock: [makeRock(2, 13, 8)],
  houses: [makeHouse(3, 46, 42, false), makeHouse(9, 38, 36, false), makeHouse(21, 54, 50, false)],
  housesLit: [makeHouse(3, 46, 42, true), makeHouse(9, 38, 36, true), makeHouse(21, 54, 50, true)],
  beacon: [makeBeacon()],
};

// 3 x 5 digits for the amounts that float above the Road
export const DIGITS: Record<string, string[]> = {
  '0': ['###', '#.#', '#.#', '#.#', '###'], '1': ['.#.', '##.', '.#.', '.#.', '###'], '2': ['###', '..#', '###', '#..', '###'],
  '3': ['###', '..#', '.##', '..#', '###'], '4': ['#.#', '#.#', '###', '..#', '..#'], '5': ['###', '#..', '###', '..#', '###'],
  '6': ['###', '#..', '###', '#.#', '###'], '7': ['###', '..#', '.#.', '.#.', '.#.'], '8': ['###', '#.#', '###', '#.#', '###'],
  '9': ['###', '#.#', '###', '..#', '###'], '+': ['...', '.#.', '###', '.#.', '...'], '-': ['...', '...', '###', '...', '...'],
};
