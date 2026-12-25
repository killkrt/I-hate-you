import { BLUE, GLOWS, GREEN, hash2, RED, type Point, type Sprite } from './sprites.ts';

/**
 * A picture made of "virtual pixels", as the lighting shader wants it.
 * albedo: red, green, blue, how much the pixel blocks light.
 * data: normal x, normal y, depth (0 near, 254 far, 255 sky), glow.
 */
export class PixelBuffer {
  readonly w: number;
  readonly h: number;
  readonly albedo: Uint8Array;
  readonly data: Uint8Array;
  readonly albedo32: Uint32Array; // the same bytes, one pixel at a time
  readonly data32: Uint32Array;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.albedo = new Uint8Array(w * h * 4);
    this.data = new Uint8Array(w * h * 4);
    this.albedo32 = new Uint32Array(this.albedo.buffer);
    this.data32 = new Uint32Array(this.data.buffer);
  }

  put(x: number, y: number, r: number, g: number, b: number, block: number, nx: number, ny: number, depth: number, glow: number): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const k = (y * this.w + x) * 4, A = this.albedo, D = this.data;
    A[k] = r; A[k + 1] = g; A[k + 2] = b; A[k + 3] = block;
    D[k] = 128 + nx; D[k + 1] = 128 + ny; D[k + 2] = depth; D[k + 3] = glow;
  }
}

export interface BlitOptions {
  flip?: boolean;
  depth?: number;
  block?: number; // how much it blocks light, 0..255
  shade?: number; // darkens the sprite, 0..1
  crouch?: boolean; // lowers the upper half by a pixel: breathing
  slope?: number; // leans the sprite along the ground; positive rises to the right
  burn?: number; // 0..1, how much of it has burnt away
  flash?: number; // 0..1, just been hit
}

/** Draws a sprite standing on (x, y) and returns where its flame point ends up. */
export function blit(out: PixelBuffer, s: Sprite, x: number, y: number, o: BlitOptions = {}): Point {
  const { flip = false, depth = 0, block = 120, shade = 1, crouch = false, slope = 0, burn = 0, flash = 0 } = o;
  const x0 = Math.round(x - (flip ? s.w - s.anchor : s.anchor)), y0 = Math.round(y) - s.h, waist = s.h * 0.55;
  const lean = (sx: number): number => (slope ? -Math.round((sx + 0.5 - s.w / 2) * slope) : 0);
  const fx = flip ? s.w - s.flame.x : s.flame.x;
  const point = { x: x0 + fx + 0.5, y: y0 + s.flame.y + (crouch ? 1 : 0) + lean(fx) };
  if (x0 >= out.w || x0 + s.w < 0) return point;

  for (let sx = 0; sx < s.w; sx++) {
    const X = x0 + sx;
    if (X < 0 || X >= out.w) continue;
    const column = flip ? s.w - 1 - sx : sx, dy = y0 + lean(sx);
    for (let sy = s.h - 1; sy >= 0; sy--) {
      const k = sy * s.w + column, c = s.index[k];
      if (!c) continue;
      const Y = dy + sy + (crouch && sy < waist ? 1 : 0);
      if (burn > 0) {
        const h = hash2(column * 7 + s.w, sy * 3 + s.h);
        if (h < burn) continue;
        if (h < burn + 0.1) { out.put(X, Y, 255, 150, 50, block, 0, 0, depth, 255); continue; }
      }
      let r = RED[c] * shade, g = GREEN[c] * shade, b = BLUE[c] * shade, glow = GLOWS[c];
      if (flash > 0) {
        r += (255 - r) * flash * 0.8; g += (150 - g) * flash * 0.8; b += (70 - b) * flash * 0.8;
        glow = Math.max(glow, flash * 80);
      }
      out.put(X, Y, r, g, b, block, flip ? -s.nx[k] : s.nx[k], s.ny[k], depth, glow);
    }
  }
  return point;
}
