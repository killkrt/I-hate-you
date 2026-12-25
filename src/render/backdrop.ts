import { clamp, randomFrom } from '../sim/math.ts';
import { heightAt, type Road } from '../sim/road.ts';
import { blit, PixelBuffer } from './buffer.ts';
import { BLUE, colourOf, GREEN, hash2, RED, SPRITES } from './sprites.ts';

/** Height of the drawn ground: the Road plus a pixel or two of roughness. Up is negative, as on screen. */
export const groundY = (road: Road, x: number): number =>
  -Math.round(heightAt(road, x) + 1.2 * Math.sin(x * 0.117 + 0.4) + 0.9 * Math.sin(x * 0.043 + 1.1));

const pack = (r: number, g: number, b: number, a: number): number => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
const SKY = pack(128, 128, 255, 0);

interface Layer { parallax: number; left: number; w: number; h: number; base: number; pixels: Uint32Array; fill: number; data: number }

/**
 * Everything that never changes during a Journey: far hills, trees and the
 * ground. Painted once into long strips, then copied to the screen each frame.
 */
export class Backdrop {
  private readonly layers: Layer[];
  private readonly ground: PixelBuffer;
  private readonly left: number; // Road position of the ground strip's first column
  private readonly top: number; // rows above height 0
  private readonly horizon: number;

  constructor(road: Road, viewW: number, viewH: number, horizon: number) {
    this.horizon = horizon;
    const k = viewH / 200, span = road.length + 400;
    this.layers = [
      paintHills({ parallax: 0.08, base: 50 * k, amp: 26 * k, f: 0.011, phase: 1.3, colour: [62, 70, 92], depth: 215, pines: false }, viewW, span),
      paintHills({ parallax: 0.18, base: 32 * k, amp: 17 * k, f: 0.019, phase: 4.1, colour: [48, 54, 70], depth: 170, pines: false }, viewW, span),
      paintHills({ parallax: 0.36, base: 15 * k, amp: 12 * k, f: 0.031, phase: 2.2, colour: [36, 40, 50], depth: 125, pines: true }, viewW, span),
    ];
    const highest = Math.max(...road.points.map((p) => p[1]));
    this.left = -(viewW >> 1) - 120;
    this.top = Math.ceil(highest) + 68;
    this.ground = new PixelBuffer(road.length + 300 - this.left + (viewW >> 1), this.top + viewH - horizon + 2);
    this.paintTrees(road);
    this.paintGround(road, viewH - horizon);
    this.paintProps(road);
  }

  private paintTrees(road: Road): void {
    const random = randomFrom(road.length);
    const kinds = [...SPRITES.pines, ...SPRITES.pines, ...SPRITES.trees];
    for (let x = this.left; x < road.length - 30; x += 12 + random() * 34 + (random() < 0.12 ? 60 : 0)) {
      const wx = Math.round(x);
      blit(this.ground, kinds[Math.floor(random() * kinds.length)], wx - this.left, this.top + groundY(road, wx) + 2, {
        depth: 80, block: 0, shade: 0.62, flip: random() < 0.5,
      });
    }
  }

  private paintGround(road: Road, below: number): void {
    const out = this.ground;
    for (let x = 0; x < out.w; x++) {
      const wx = x + this.left, y0 = this.top + groundY(road, wx);
      const slope = (groundY(road, wx + 2) - groundY(road, wx - 2)) / 4, nx = clamp(Math.round(slope * 70), -80, 80);
      for (let y = y0; y < out.h; y++) {
        const deep = y - y0, h = hash2(wx, y);
        let ch = h < 0.33 + deep * 0.004 ? 'D' : 'd';
        if (deep === 0) ch = h < 0.3 ? 'j' : 'a';
        else if (deep === 1) ch = h < 0.6 ? 'a' : 'A';
        else if (deep === 2) ch = h < 0.5 ? 'A' : 'D';
        else if (deep > 3 && hash2(wx >> 1, y >> 1) > 0.965) ch = h < 0.5 ? 'p' : 'P'; // pebbles
        else if (deep > 5 && hash2((wx / 7) | 0, (y / 2) | 0) > 0.9) ch = 'D'; // strata
        const c = colourOf(ch), fade = clamp(1 - (deep - 6) / below, 0.3, 1);
        const block = deep < 2 ? 30 : deep < 9 ? 30 + (deep - 2) * 22 : 215;
        out.put(x, y, RED[c] * fade, GREEN[c] * fade, BLUE[c] * fade, block, nx, -100, 0, 0);
      }
      const tuft = hash2(wx, 999);
      for (let i = 1; i <= (tuft < 0.07 ? 2 : tuft < 0.3 ? 1 : 0); i++) {
        const c = colourOf(tuft < 0.1 ? 'j' : 'a');
        out.put(x, y0 - i, RED[c], GREEN[c], BLUE[c], 0, 0, -90, 0, 0);
      }
    }
  }

  private paintProps(road: Road): void {
    const random = randomFrom(road.length + 1), kinds = [SPRITES.rock[0], ...SPRITES.bushes, ...SPRITES.bushes];
    for (let x = this.left + 20; x < road.length + 280; x += 50 + random() * 90) {
      const wx = Math.round(x), prop = kinds[Math.floor(random() * kinds.length)];
      blit(this.ground, prop, wx - this.left, this.top + groundY(road, wx) + 1, { block: prop === kinds[0] ? 200 : 50, flip: random() < 0.5 });
    }
  }

  /** Fills the whole picture. camX is the Road position at the centre, camY the height it looks at. */
  draw(out: PixelBuffer, camX: number, camY: number): void {
    const { w, h, albedo32, data32 } = out, half = w >> 1;
    albedo32.fill(0);
    data32.fill(SKY);
    for (const L of this.layers) {
      const x0 = clamp(Math.round(camX * L.parallax) - half - L.left, 0, L.w - w);
      const y0 = Math.round(this.horizon - L.base + camY * L.parallax * 0.5);
      for (let y = Math.max(0, y0); y < h; y++) {
        const o = y * w;
        if (y - y0 >= L.h) {
          albedo32.fill(L.fill, o, o + w);
          data32.fill(L.data, o, o + w);
          continue;
        }
        const row = (y - y0) * L.w + x0;
        for (let x = 0; x < w; x++) {
          const p = L.pixels[row + x];
          if (p) { albedo32[o + x] = p; data32[o + x] = L.data; }
        }
      }
    }
    const G = this.ground, gx = clamp(camX - half - this.left, 0, G.w - w), dy = this.top - this.horizon - camY;
    for (let y = Math.max(0, -dy); y < h; y++) {
      const o = y * w, row = Math.min(G.h - 1, y + dy) * G.w + gx;
      for (let x = 0; x < w; x++) {
        const d = G.data32[row + x];
        if (d) { data32[o + x] = d; albedo32[o + x] = G.albedo32[row + x]; }
      }
    }
  }
}

interface Hills { parallax: number; base: number; amp: number; f: number; phase: number; colour: [number, number, number]; depth: number; pines: boolean }

function paintHills(H: Hills, viewW: number, span: number): Layer {
  const headroom = 14, left = -(viewW >> 1) - Math.ceil(200 * H.parallax) - 2;
  const w = viewW + Math.ceil(span * H.parallax) + 8, h = Math.ceil(H.amp * 2) + headroom;
  const pixels = new Uint32Array(w * h), [r, g, b] = H.colour, fill = pack(r, g, b, 0) || 1;
  const top = (x: number): number => Math.round(headroom + H.amp * (1 - 0.55 * Math.sin(x * H.f + H.phase) - 0.3 * Math.sin(x * H.f * 2.3 + H.phase * 2) - 0.15 * Math.sin(x * H.f * 5.1 + H.phase)));
  for (let x = 0; x < w; x++) for (let y = top(x); y < h; y++) pixels[y * w + x] = fill;
  if (H.pines) {
    const random = randomFrom(31), dark = pack(r - 6, g - 6, b - 6, 0);
    for (let x = 4; x < w - 4; x += 5 + Math.floor(random() * 16)) {
      const y = top(x), tall = 5 + Math.floor(random() * 8);
      for (let j = 0; j < tall; j++) {
        const wide = Math.floor(j * 0.42);
        for (let i = -wide; i <= wide; i++) if (y - tall + j >= 0 && x + i >= 0 && x + i < w) pixels[(y - tall + j) * w + x + i] = dark;
      }
    }
  }
  return { parallax: H.parallax, left, w, h, base: H.base + H.amp + headroom, pixels, fill, data: pack(128, 128, H.depth, 0) };
}
