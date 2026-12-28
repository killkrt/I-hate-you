import type { Point, Sprite } from './art.ts';

export const STRIDE = 18; // numbers per quad

export interface DrawOptions {
  flip?: boolean;
  scale?: number;
  squash?: number; // height only: breathing, or steeper hills
  slope?: number; // leans along the ground; positive rises to the right
  turn?: number; // radians, clockwise, around the point it stands on
  haze?: number; // 0 near, 1 lost in the distance
  mist?: number; // extra haze that gathers at its foot
  shade?: number; // darkens it, 0..1
  bare?: boolean; // earth and grass take the colours of stone
  gloss?: number; // wet ground
  burn?: number; // 0..1, how much of it has burnt away
  ghost?: number; // 0..1, a see-through outline of something that is not there yet
  open?: number; // 0..1, how much its lower part lets through what is behind it; not together with burn or ghost
  glow?: number; // shines by itself
  flash?: number; // 0..1, just been hit
  block?: number; // how much it blocks light, 0..1
  seed?: number; // how it burns; for the backdrop, how far its mist has slid
}

/** Quads of one frame, in world units with y down, drawn in the order they were added. */
export class Batch {
  data = new Float32Array(STRIDE * 512);
  count = 0;

  clear(): void { this.count = 0; }

  /** Any parallelogram: its top left corner, its top side and its left side. */
  quad(x: number, y: number, ax: number, ay: number, bx: number, by: number, u: number, v: number, uw: number, vh: number, p: readonly number[]): void {
    if ((this.count + 1) * STRIDE > this.data.length) {
      const more = new Float32Array(this.data.length * 2);
      more.set(this.data);
      this.data = more;
    }
    const d = this.data, k = this.count++ * STRIDE;
    d[k] = x; d[k + 1] = y; d[k + 2] = ax; d[k + 3] = ay; d[k + 4] = bx; d[k + 5] = by;
    d[k + 6] = u; d[k + 7] = v; d[k + 8] = uw; d[k + 9] = vh;
    for (let i = 0; i < 8; i++) d[k + 10 + i] = p[i];
  }

  /** Draws a sprite standing on (x, y) and returns where one of its points ends up. */
  sprite(s: Sprite, x: number, y: number, o: DrawOptions = {}, point = 'flame'): Point {
    const { flip = false, scale = 1, squash = 1, slope = 0, turn = 0 } = o;
    const c = Math.cos(turn), n = Math.sin(turn), side = flip ? -1 : 1;
    // from the sprite's own units to the screen
    const at = (px: number, py: number): Point => {
      const lx = px * side * scale, ly = py * scale * squash - lx * slope;
      return { x: x + lx * c - ly * n, y: y + lx * n + ly * c };
    };
    const a = at(s.x, s.y), b = at(s.x + s.w, s.y), d = at(s.x, s.y + s.h);
    this.quad(a.x, a.y, b.x - a.x, b.y - a.y, d.x - a.x, d.y - a.y, s.u, s.v, s.uw, s.vh, [
      o.haze ?? 0, o.mist ?? 0, (o.shade ?? 1) * (o.bare ? -1 : 1), o.gloss ?? 0, o.open ? -1 - o.open : o.ghost ? -o.ghost : o.burn ?? 0, Math.max(o.glow ?? 0, (o.flash ?? 0) * 0.5), (o.block ?? 0) + (o.flash ? 2 : 0), o.seed ?? 0,
    ]);
    const p = s.points[point];
    return p ? at(p.x, p.y) : { x, y };
  }
}
