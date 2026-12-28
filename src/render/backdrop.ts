import { CFG } from '../sim/config.ts';
import { clamp, randomFrom } from '../sim/math.ts';
import { heightAt, type Road } from '../sim/road.ts';
import type { Village } from '../sim/villages.ts';
import { sprite, type Sprite } from './art.ts';
import type { Batch, DrawOptions } from './batch.ts';
import type { View } from './gpu.ts';
import { placeOf, type HillPlan } from './places.ts';

/** Height of the drawn ground: the Road plus a little roughness. Up is negative, as on screen. */
export const groundY = (road: Road, x: number): number =>
  -(heightAt(road, x) + 1.2 * Math.sin(x * 0.117 + 0.4) + 0.9 * Math.sin(x * 0.043 + 1.1));

/** How a thing this wide lies on the drawn ground: its lean, and how deep it must sink so that neither end hangs in the air. */
export function lieOn(road: Road, x: number, width: number): { slope: number; sink: number } {
  const half = width / 2, left = groundY(road, x - half), right = groundY(road, x + half);
  return { slope: (left - right) / width, sink: Math.max(0, (left + right) / 2 - groundY(road, x)) };
}

interface Hills { picture: Sprite; plan: HillPlan }
interface Standing { picture: Sprite; x: number; parallax: number; sink: number; look: DrawOptions }

const STEP = 8; // the ground is bent along the Road in pieces this wide
const SEAM = 5; // how much a picture and its continuation upside down overlap: the lower edge of a picture is not straight
const NEAREST = 2; // from this one on, the hills go on below their foot
const DRIES = 8; // this far from the edge of a Shelter the ground is as wet as in the open

/** Everything that never changes during a Journey: hills, trees, the ground and what grows on it. */
export class Backdrop {
  private readonly road: Road;
  private readonly ground = sprite('ground');
  private readonly hills: Hills[];
  private readonly landmark: Standing;
  private readonly bare: boolean;
  private readonly trees: Standing[] = [];
  private readonly props: Standing[] = [];
  private readonly front: Standing[] = [];

  constructor(village: Village) {
    const { road } = village, { hills, landmark, pineShare, bare } = placeOf(village), { x, parallax, sink, scale, haze, mist } = landmark;
    this.road = road;
    this.bare = !!bare;
    this.hills = hills.map((plan) => ({ picture: sprite(plan.picture), plan }));
    this.landmark = { picture: sprite(landmark.picture), x, parallax, sink, look: { haze, mist, scale, seed: parallax } };
    const random = randomFrom(road.length), pick = (names: string[]): Sprite => sprite(names[Math.floor(random() * names.length)]);
    const pines = ['pine0', 'pine1', 'pine2'], dead = ['tree0', 'tree1', 'tree2'];
    const row = (from: number, to: number, gap: number, spread: number, put: (x: number) => void): void => { for (let x = from; x < to; x += gap + random() * spread) put(x); };
    const tufts = ['tuft0', 'tuft1', 'tuft2'], rocks = ['rock0', 'rock1', 'rock2'], bushes = bare ? rocks : ['bush0', 'bush1'];
    const missing = (): boolean => !!bare && random() > bare.trees;
    // a wood in the mist, then the trees beside the Road
    row(-260, road.length * 0.62 + 300, 13, 46, (x) => {
      if (missing()) return;
      const pine = random() < pineShare;
      this.trees.push({ picture: pick(pine ? pines : dead), x, parallax: 0.62, sink: 7, look: { flip: random() < 0.5, scale: 0.62 + random() * 0.34, haze: 0.22 + random() * 0.12, mist: 0.75, shade: 0.8, seed: 0.62 } });
    });
    row(-150, road.length - 40, 62, 150, (x) => {
      if (missing()) return;
      this.trees.push({ picture: pick(dead), x, parallax: 1, sink: 1.2, look: { flip: random() < 0.5, scale: 0.8 + random() * 0.32, haze: 0.05, mist: 0.12, seed: 1 } });
      if (random() < 0.45) this.trees.push({ picture: pick(pines), x: x + 24 + random() * 40, parallax: 1, sink: 0.8, look: { flip: random() < 0.5, scale: 0.75 + random() * 0.3, haze: 0.09, mist: 0.2, shade: 0.85, seed: 1 } });
    });
    row(-170, road.length + 330, 16, 40, (x) => {
      const what = x > road.length + 20 ? 0 : random(), picture = what < 0.55 ? pick(tufts) : what < 0.8 ? pick(bushes) : pick(rocks);
      const flip = random() < 0.5, scale = 0.7 + random() * 0.45, { slope, sink } = lieOn(road, x, picture.w * scale);
      this.props.push({ picture, x, parallax: 1, sink: sink - 1.2, look: { flip, scale, slope, bare: this.bare } });
    });
    if (bare) row(-230, road.length + 330, 5, 15, (x) => { // stones on the slope in front of the Road, larger towards the viewer
      const near = random();
      this.props.push({ picture: pick(rocks), x, parallax: 1, sink: 9 + 38 * near, look: { flip: random() < 0.5, scale: (0.25 + 0.5 * near) * (0.6 + 0.8 * random()), slope: lieOn(road, x, 12).slope, shade: 0.85, bare: true } });
    });
    if (bare) row(-60, road.length - 60, 95, 150, (x) => { // the way over the pass is marked, for whoever crosses it in the snow
      const picture = pick(['cairn0', 'cairn1', 'cairn2']), scale = 0.65 + random() * 0.3; // lower than a Shade, so that nobody takes one for the other in the dark
      this.props.push({ picture, x, parallax: 1, sink: lieOn(road, x, picture.w * scale * 0.5).sink - 1.5, look: { flip: random() < 0.5, scale } });
    });
    row(-300, road.length * 1.25 + 420, 26, 62, (x) => {
      const what = random(), picture = what < (bare ? 0.4 : 0.62) ? pick(tufts) : what < 0.8 ? pick(bushes) : pick(rocks.slice(0, 2));
      this.front.push({ picture, x, parallax: 1.25, sink: 0, look: { flip: random() < 0.5, scale: 1.7 + random() * 1.1, shade: 0.62, bare: this.bare } });
    });
  }

  private stand(out: Batch, v: View, s: Standing, y: number): void {
    const x = s.x - v.camX * s.parallax + v.w / 2, reach = s.picture.w * (s.look.scale ?? 1);
    if (x > -reach && x < v.w + reach) out.sprite(s.picture, x, y + s.sink, s.look);
  }

  /** What lies behind the Road, from far to near. */
  drawBehind(out: Batch, v: View): void {
    this.hills.forEach(({ picture, plan: h }, i) => {
      const width = picture.w * h.scale, middle = h.shift - v.camX * h.parallax + v.w / 2;
      const y = v.horizon + h.foot + v.camY * h.parallax * 0.5;
      for (let x = middle - Math.ceil((middle + width / 2) / width) * width; x - width / 2 < v.w; x += width) {
        if (x + width / 2 <= 0) continue;
        const look: DrawOptions = { flip: h.flip, scale: h.scale, squash: h.squash ?? 1, haze: h.haze, mist: h.mist, seed: h.parallax };
        out.sprite(picture, x, y, look);
        if (i < NEAREST) continue;
        // on a climb the Road falls away below the foot of the nearer hills: there they go on, upside down, so that the mist of the foot does too
        const foot = (picture.y + picture.h) * h.scale * look.squash!;
        out.sprite(picture, x, y + 2 * foot - SEAM, { ...look, squash: -look.squash! });
      }
      if (i === 0) this.stand(out, v, this.landmark, v.horizon + v.camY * this.landmark.parallax * 0.5);
    });
    for (const t of this.trees) this.stand(out, v, t, t.parallax === 1 ? groundY(this.road, t.x) + v.camY + v.horizon : v.horizon + v.camY * 0.3);
  }

  /** How far x is from the nearest Shelter's edge: negative under it. */
  private outside(x: number): number { return Math.min(...this.road.shelters.map((at) => Math.abs(x - at) - CFG.RAIN.SHELTER)); }

  drawGround(out: Batch, v: View): void {
    const g = this.ground, left = v.camX - v.w / 2;
    for (let from = Math.floor(left / STEP) * STEP; from < left + v.w; from += STEP) {
      const step = Math.abs(this.outside(from + STEP / 2)) < DRIES + STEP ? 1 : STEP; // finer where it turns from wet to dry
      for (let x = from; x < from + STEP; x += step) {
        const y0 = groundY(this.road, x), y1 = groundY(this.road, x + step);
        const along = (((x % g.w) + g.w) % g.w) / g.w, top = v.camY + v.horizon + g.y;
        const wet = clamp(this.outside(x + step / 2) / DRIES, 0, 1) ** 2.5;
        // a hair wider than it should be, so that no gap shows between the pieces
        const piece = (y: number, high: number): void => out.quad(x - left, y, step + 0.02, y1 - y0, 0, high, g.u + along * g.uw, g.v, (step / g.w) * g.uw, g.vh, [0, 0, this.bare ? -1 : 1, wet, 0, 0, 0, 0]);
        // on a steep descent the picture ends above the bottom of the screen: there it goes on, upside down
        if (Math.min(y0, y1) + top + g.h - SEAM < v.h) piece(y0 + top + 2 * g.h - SEAM, -g.h);
        piece(y0 + top, g.h);
      }
    }
    for (const p of this.props) this.stand(out, v, p, groundY(this.road, p.x) + v.camY + v.horizon);
  }

  /** Dark grass and stones close to the viewer. */
  drawFront(out: Batch, v: View): void {
    for (const p of this.front) this.stand(out, v, p, v.h + 5);
  }
}
