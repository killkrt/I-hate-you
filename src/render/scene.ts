import { throwTarget } from '../sim/bearer.ts';
import { cartSpeed, isTravelling, lightRadius, type Forecast } from '../sim/cart.ts';
import { CFG } from '../sim/config.ts';
import { clamp } from '../sim/math.ts';
import { heightAt, slopeAt } from '../sim/road.ts';
import type { GameEvent, Journey, ShadeKind, Side } from '../sim/types.ts';
import { Backdrop, groundY } from './backdrop.ts';
import { blit, PixelBuffer, type BlitOptions } from './buffer.ts';
import { FireList, Gpu } from './gpu.ts';
import { lookOf } from './look.ts';
import { DIGITS, hash2, SPRITES, type Point, type Sprite } from './sprites.ts';

interface Particle { smoke: boolean; x: number; y: number; vx: number; vy: number; wobble: number; seed: number; life: number; max: number }
interface Floating { text: string; x: number; y: number; life: number; colour: [number, number, number] }
interface Flash { x: number; y: number; radius: number; life: number; max: number; power: number }
interface Remains { sprite: Sprite; x: number; flip: boolean; life: number }
interface Pebble { from: number; to: number; life: number }

const HOUSES = [[45, 0], [100, 1], [158, 2], [215, 0]] as const; // distance past the end of the Road, kind
const BEACON = 18;
const VIEW_HEIGHT = 200; // the screen is about this many virtual pixels tall

const wave = (t: number, seed: number): number =>
  0.5 * Math.sin(t * 11.3 + seed) + 0.3 * Math.sin(t * 17.7 + seed * 2.3) + 0.2 * Math.sin(t * 29.1 + seed * 5.1);
const chance = (perSecond: number, dt: number): boolean => Math.random() < perSecond * dt;

/** Draws a Journey. Reads the simulation, never changes it. */
export class Scene {
  /** Screen pixels given up per virtual pixel to keep slow devices smooth. */
  private saving = 0;
  private readonly canvas: HTMLCanvasElement;
  private readonly gpu: Gpu;
  private readonly fires = new FireList();
  private picture!: PixelBuffer;
  private backdrop!: Backdrop;
  private road: Journey['road'];
  private horizon = 0;
  private scale = 1;
  private groundAt: number; // share of the screen above the ground
  private camX = 0;
  private camY = 0;
  private viewX = 0; // the camera on whole pixels
  private viewY = 0;
  private lookAhead = 0;
  private time = 0;
  private walk = 0;
  private wheel = 0;
  private lastCartX = 0;
  private strikeTime = 0;
  private burstTime = 0;
  private hurt = 0;
  private relit = 0; // seconds since the Village was relit
  private particles: Particle[] = [];
  private floating: Floating[] = [];
  private flashes: Flash[] = [];
  private remains: Remains[] = [];
  private pebbles: Pebble[] = [];
  private hitTimes = new Map<number, number>(); // Shade or Follower id -> flash time left
  private lunges = new Map<number, number>();

  constructor(canvas: HTMLCanvasElement, j: Journey, touch: boolean) {
    this.canvas = canvas;
    this.road = j.road;
    this.groundAt = touch ? 0.7 : 0.76;
    this.gpu = new Gpu(canvas);
    this.reset(j);
    this.resize();
  }

  reset(j: Journey): void {
    this.road = j.road;
    this.camX = j.bearer.x;
    this.camY = heightAt(j.road, j.bearer.x);
    this.lastCartX = j.cart.x;
    this.relit = this.strikeTime = this.burstTime = this.hurt = 0;
    this.particles = [];
    this.floating = [];
    this.flashes = [];
    this.remains = [];
    this.pebbles = [];
    this.hitTimes.clear();
    this.lunges.clear();
  }

  setTouch(touch: boolean): void {
    this.groundAt = touch ? 0.7 : 0.76;
    this.resize();
  }

  /** Lowers the screen resolution by one step. Returns false when there is nothing left to give up. */
  save(): boolean {
    if (this.scale - this.saving <= 2) return false;
    this.saving++;
    this.resize();
    return true;
  }

  resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), w = innerWidth * dpr, h = innerHeight * dpr;
    this.scale = Math.max(1, Math.round(h / VIEW_HEIGHT));
    const viewW = Math.max(16, Math.ceil(w / this.scale)), viewH = Math.max(16, Math.ceil(h / this.scale));
    const drawn = Math.max(1, this.scale - this.saving);
    this.canvas.width = viewW * drawn;
    this.canvas.height = viewH * drawn;
    // The canvas may stick out by less than one virtual pixel, so that pixels stay square.
    this.canvas.style.width = `${(viewW * this.scale) / dpr}px`;
    this.canvas.style.height = `${(viewH * this.scale) / dpr}px`;
    if (this.picture?.w === viewW && this.picture.h === viewH && this.horizon === Math.round(viewH * this.groundAt)) return;
    this.horizon = Math.round(viewH * this.groundAt);
    this.picture = new PixelBuffer(viewW, viewH);
    this.backdrop = new Backdrop(this.road, viewW, viewH, this.horizon);
    this.gpu.resize(viewW, viewH);
  }

  get size(): string { return `${this.picture.w}x${this.picture.h} x${this.scale - this.saving}`; }

  // ---------------------------------------------------------------- what just happened

  react(j: Journey, events: GameEvent[]): void {
    const y = (x: number): number => groundY(this.road, x);
    for (const e of events) {
      switch (e.type) {
        case 'gain': this.float(`+${format(e.fire)}`, e.x, y(e.x) - 30, [255, 190, 80]); this.sparks(e.x, y(e.x) - 4, 6, 0.6); break;
        case 'spend': this.float(`-${format(e.fire)}`, e.x, y(e.x) - 34, [255, 236, 200]); break;
        case 'steal': this.float(`-${format(e.fire)}`, e.x, y(e.x) - 62, [255, 70, 50]); break;
        case 'strike': this.strikeTime = 0.18; this.sparks(e.x + e.face * 16, y(e.x) - 15, 7, 0.7, e.face * 45); break;
        case 'burst':
          this.burstTime = 0.45;
          this.flashes.push({ x: e.x, y: y(e.x) - 16, radius: 130, life: 0.5, max: 0.5, power: 3.2 });
          for (let i = 0; i < 44; i++) this.sparks(e.x, y(e.x) - 10, 1, 0.5, (i / 43 - 0.5) * 190);
          break;
        case 'throwLands': this.sparks(e.x, y(e.x) - 10, 16, 1); this.flashes.push({ x: e.x, y: y(e.x) - 10, radius: 62, life: 0.35, max: 0.35, power: 2.4 }); break;
        case 'struck': this.hurt = 1; this.sparks(e.x, y(e.x) - 18, 10, 0.8); break;
        case 'fall': this.hurt = 1; for (let i = 0; i < 12; i++) this.smoke(e.x + (Math.random() - 0.5) * 12, y(e.x) - 12); break;
        case 'rise': this.flashes.push({ x: e.x, y: y(e.x) - 16, radius: 90, life: 0.6, max: 0.6, power: 2 }); this.sparks(e.x, y(e.x) - 10, 14, 1); break;
        case 'shadeHit': this.hitTimes.set(e.id, 0.14); break;
        case 'shadeDies': case 'shadeBurns': {
          this.remains.push({ sprite: shadeSprites(e.kind)[0], x: e.x, flip: e.x > j.cart.x, life: 0 });
          this.sparks(e.x, y(e.x) - 8, e.type === 'shadeBurns' ? 8 : 5, 0.7);
          break;
        }
        case 'lurkerWakes': for (let i = 0; i < 10; i++) this.smoke(e.x + (Math.random() - 0.5) * 16, y(e.x) - 6); break;
        case 'followerHit': this.hitTimes.set(e.id, 0.14); break;
        case 'followerAttacks': this.lunges.set(e.id, 0.16); if (e.kind === 'slinger') this.pebbles.push({ from: e.x, to: e.to, life: 0 }); break;
        case 'followerDies': for (let i = 0; i < 12; i++) this.smoke(e.x + (Math.random() - 0.5) * 8, y(e.x) - Math.random() * 18); break;
        case 'barricadeHit': this.sparks(e.x, y(e.x) - 10, 3, 0.5); break;
        case 'barricadeBreaks': this.sparks(e.x, y(e.x) - 8, 18, 0.9); break;
        case 'hire': this.sparks(e.x, y(e.x) - 14, 10, 0.8); break;
        case 'build': this.sparks(e.x, y(e.x) - 12, 10, 0.8); break;
        case 'stoke': this.sparks(j.cart.x, y(j.cart.x) - 40, 26, 1.7); break;
        case 'nightfall': case 'dawn': this.barricadeDust(j); break;
      }
    }
  }

  private barricadeDust(j: Journey): void { for (const b of j.barricades) this.sparks(b.x, groundY(this.road, b.x) - 8, 8, 0.6); }
  private float(text: string, x: number, y: number, colour: Floating['colour']): void { this.floating.push({ text, x, y, life: 0, colour }); }
  private sparks(x: number, y: number, count: number, power: number, drift = 0): void {
    const r = Math.random;
    for (let i = 0; i < count; i++) {
      this.particles.push({
        smoke: false, x: x + (r() - 0.5) * 5, y: y + (r() - 0.5) * 4, vx: (r() - 0.5) * 22 * power + drift * (0.5 + r()), vy: -(12 + r() * 26) * power,
        wobble: 7, seed: r() * 9, life: 0, max: 0.35 + r() * 0.8 * Math.max(0.6, power),
      });
    }
  }
  private smoke(x: number, y: number): void {
    const r = Math.random;
    this.particles.push({ smoke: true, x, y, vx: (r() - 0.5) * 3, vy: -(4 + r() * 5), wobble: 3, seed: r() * 9, life: 0, max: 0.8 + r() * 1.2 });
  }

  // ---------------------------------------------------------------- one frame

  draw(j: Journey, forecast: Forecast, dt: number): void {
    this.time += dt;
    this.advance(j, dt);
    const { picture, fires } = this;
    this.backdrop.draw(picture, this.viewX, this.viewY);
    fires.clear();
    fires.light(-999, 0, 0, 0, 0, 0); // the Cart and the Torch fill these two
    fires.light(-999, 0, 0, 0, 0, 0);
    for (const f of this.flashes) {
      const k = (f.life / f.max) * f.power;
      fires.light(this.sx(f.x), this.sy(f.y), f.radius, 1.7 * k, 0.8 * k, 0.28 * k);
    }
    this.drawVillage(j);
    this.drawThings(j, dt);
    this.drawCamp(j);
    this.drawCart(j, dt);
    this.drawFollowers(j);
    this.drawShades(j, dt);
    this.drawBearer(j, dt);
    this.drawThrown(j);
    this.drawEmbers(j);
    this.drawSigns(j, forecast);
    this.drawParticles();
    this.drawForeground();
    this.gpu.draw(picture, fires, {
      time: this.time, camX: this.viewX, camY: this.viewY, horizon: this.horizon, hurt: this.hurt * 0.8, fog: 0.55, look: lookOf(j),
    });
  }

  private sx(x: number): number { return x - this.viewX + (this.picture.w >> 1); }
  private sy(y: number): number { return y + this.viewY + this.horizon; }
  private inView(x: number, margin = 40): boolean { return Math.abs(x - this.camX) < this.picture.w / 2 + margin; }
  private place(s: Sprite, x: number, o?: BlitOptions, raise = 0): Point {
    return blit(this.picture, s, this.sx(x), this.sy(groundY(this.road, Math.round(x)) - raise), o);
  }

  private advance(j: Journey, dt: number): void {
    const b = j.bearer, focus = b.fallen > 0 ? j.cart.x : b.x;
    this.lookAhead += ((b.fallen > 0 ? 0 : b.face * 16) - this.lookAhead) * (1 - Math.exp(-dt * 1.6));
    this.camX += (focus + this.lookAhead - this.camX) * (1 - Math.exp(-dt * 7));
    let height = 0;
    for (let d = -90; d <= 90; d += 30) height += heightAt(this.road, this.camX + d) / 7;
    this.camY += (height - this.camY) * (1 - Math.exp(-dt * 4));
    this.viewX = Math.round(this.camX);
    this.viewY = Math.round(this.camY);

    if (b.moving) this.walk += dt;
    this.wheel += (j.cart.x - this.lastCartX) / 7.5;
    this.lastCartX = j.cart.x;
    this.strikeTime = Math.max(0, this.strikeTime - dt);
    this.burstTime = Math.max(0, this.burstTime - dt);
    this.hurt = Math.max(0, this.hurt - dt * 2.5);
    if (j.outcome === 'arrived') this.relit += dt;
    for (const map of [this.hitTimes, this.lunges]) for (const [id, t] of map) { if (t <= dt) map.delete(id); else map.set(id, t - dt); }
    for (const p of this.particles) {
      p.life += dt;
      p.x += (p.vx + Math.sin(this.time * 3 + p.seed) * p.wobble) * dt;
      p.y += p.vy * dt;
      p.vy *= 1 - 0.5 * dt;
      p.vx *= 1 - 1.5 * dt;
    }
    this.particles = this.particles.filter((p) => p.life < p.max);
    for (const f of this.floating) { f.life += dt; f.y -= 11 * dt; }
    this.floating = this.floating.filter((f) => f.life < 1.3);
    for (const f of this.flashes) f.life -= dt;
    this.flashes = this.flashes.filter((f) => f.life > 0);
    for (const r of this.remains) r.life += dt * 1.8;
    this.remains = this.remains.filter((r) => r.life < 1);
    for (const p of this.pebbles) p.life += dt * 6;
    this.pebbles = this.pebbles.filter((p) => p.life < 1);
  }

  private drawVillage(j: Journey): void {
    const end = j.road.length;
    if (!this.inView(end + 130, 160)) return;
    HOUSES.forEach(([at, kind], i) => {
      const lit = this.relit > 0.9 + i * 0.45, x = end + at;
      this.place((lit ? SPRITES.housesLit : SPRITES.houses)[kind], x, { block: 0, shade: 0.9, flip: i % 2 === 1 });
      if (lit) this.fires.light(this.sx(x), this.sy(groundY(this.road, x) - 18), 70, 1.1, 0.55, 0.18);
    });
    const flame = this.place(SPRITES.beacon[0], end + BEACON, { block: 60 }, -1);
    const k = clamp(this.relit / 1.2, 0, 1);
    if (k > 0) {
      this.fires.flame(flame.x, flame.y + 1, 46 * k, 8);
      this.fires.light(flame.x, flame.y - 12, 240 * k, 2.6 * k, 1.2 * k, 0.4 * k);
    }
  }

  private drawThings(j: Journey, dt: number): void {
    for (const t of j.things) {
      if (!this.inView(t.x)) continue;
      if (t.kind === 'wood') this.place(SPRITES.wood[0], t.x);
      if (t.kind === 'wanderer') {
        this.place(SPRITES[t.follower][0], t.x, { flip: j.bearer.x < t.x, crouch: Math.sin(this.time * 1.6 + t.x) > 0.3, shade: 0.8 });
        // no Fire of their own, only a cold lantern
        const p = this.place(SPRITES.lantern[0], t.x - 11, { block: 0 });
        this.fires.light(p.x, p.y, 30, 0.12, 0.36, 0.7);
      }
      if (t.kind === 'lurker') {
        this.place(SPRITES.bushes[0], t.x, { block: 50 });
        if (Math.sin(this.time * 0.9 + t.x) > -0.75) this.place(SPRITES.eyes[0], t.x, { block: 0 }, 5);
        if (chance(1.2, dt)) this.smoke(t.x + (Math.random() - 0.5) * 12, groundY(this.road, t.x) - 6);
      }
    }
  }

  private drawCamp(j: Journey): void {
    for (const b of j.barricades) {
      const worn = 1 - b.hp / CFG.BARRICADE.hp;
      const top = this.place(SPRITES.barricade[0], b.x, { flip: b.side < 0, burn: worn * 0.6 }, -1);
      const f = 1 + 0.14 * wave(this.time, b.x);
      this.fires.flame(top.x, top.y + 4, 11, 2.4);
      this.fires.light(top.x, top.y, 46, 1.1 * f, 0.5 * f, 0.16 * f);
    }
    // where a barricade could stand
    if (!isTravelling(j)) for (const side of [-1, 1] as Side[]) {
      const x = Math.round(j.cart.x + side * CFG.BARRICADE.distance);
      if (j.barricades.some((b) => b.side === side)) continue;
      for (const dx of [-7, -6, 6, 7]) this.glowPixel(x + dx, 1, 210, 140, 70, 90);
    }
  }

  private drawCart(j: Journey, dt: number): void {
    const frame = ((Math.floor((this.wheel * 3) / (Math.PI / 4)) % 3) + 3) % 3, load = clamp(j.load / CFG.HEAVY_AT, 0, 1);
    const rolling = isTravelling(j) && j.outcome === 'travelling';
    const fire = this.place(SPRITES.cart[frame], j.cart.x, {
      block: 85, slope: slopeAt(j.road, j.cart.x), crouch: rolling && Math.sin(j.cart.x * 1.1) > 0.75,
    });
    if (j.load <= 0) return;
    const stoked = j.cart.stoke > 0 && rolling ? 1 : 0;
    const height = (9 + 27 * load) * (1 + 0.06 * wave(this.time * 0.6, 1)) * (1 + 0.35 * stoked);
    this.fires.flame(fire.x, fire.y + 1, height * 1.35, 6 + 3.5 * load + stoked);
    const f = (0.55 + 0.75 * load) * (1 + 0.1 * wave(this.time, 0)), radius = lightRadius(j) * 1.6 * (1 + 0.03 * wave(this.time, 5));
    this.fires.lights.set([fire.x + wave(this.time, 9), fire.y - height * 0.35, radius, 0], 0);
    this.fires.colours.set([2.7 * f, 1.25 * f, 0.42 * f], 0);
    const at = this.viewX + fire.x - (this.picture.w >> 1), y = fire.y - this.horizon - this.viewY;
    if (chance(4 + 16 * load + 30 * stoked, dt)) this.sparks(at + (Math.random() - 0.5) * 8, y - height * 0.3, 1, 0.7 + load * 0.8, -cartSpeed(j) * stoked);
    // the edge of the light, where the Torch starts to burn down
    for (const side of [-1, 1]) for (const dx of [-1, 0, 1]) this.glowPixel(Math.round(j.cart.x + side * lightRadius(j)) + dx, 0, 255, 150, 60, 130);
  }

  private glowPixel(x: number, raise: number, r: number, g: number, b: number, glow: number): void {
    this.picture.put(this.sx(x), this.sy(groundY(this.road, x) - raise), r, g, b, 0, 0, 0, 0, glow);
  }

  private drawFollowers(j: Journey): void {
    for (const f of j.followers) {
      const lunge = this.lunges.has(f.id) && f.kind === 'guard' ? f.face * 3 : 0, frames = SPRITES[f.kind];
      this.place(frames[f.moving && Math.sin(this.time * 11 + f.id) > 0 ? 1 : 0], f.x + lunge, {
        flip: f.face < 0, crouch: !f.moving && Math.sin(this.time * 2 + f.id) > 0.25, flash: this.hitTimes.has(f.id) ? 1 : 0,
        shade: 0.65 + 0.35 * clamp(f.hp / CFG.FOLLOWERS[f.kind].hp, 0, 1),
      });
    }
    for (const p of this.pebbles) {
      const x = p.from + (p.to - p.from) * p.life, arc = Math.sin(p.life * Math.PI) * Math.abs(p.to - p.from) * 0.12;
      this.place(SPRITES.pebble[0], x, { block: 0 }, 13 + arc);
    }
  }

  private drawShades(j: Journey, dt: number): void {
    for (const r of this.remains) {
      this.place(r.sprite, r.x, { flip: r.flip, burn: r.life });
      if (chance(16, dt)) this.sparks(r.x + (Math.random() - 0.5) * r.sprite.w * 0.6, groundY(this.road, r.x) - Math.random() * r.sprite.h, 1, 0.6);
    }
    for (const s of j.shades) {
      if (!this.inView(s.x)) continue;
      const frames = shadeSprites(s.kind), pace = CFG.SHADES[s.kind].speed, step = Math.sin(this.time * (3 + pace * 0.28) + s.id * 1.7);
      const biting = s.cooldown > CFG.SHADES[s.kind].rate - 0.15 && s.loot === 0 ? s.face * 3 : 0;
      this.place(frames[step > 0 ? 1 : 0], s.x + biting, { flip: s.face < 0, crouch: step > 0.5, block: 150, flash: this.hitTimes.has(s.id) ? 1 : 0 });
      if (s.kind === 'lurker') this.place(SPRITES.eyes[0], s.x + s.face * 3, { block: 0 }, 14);
      if (s.loot > 0) {
        const p = this.place(SPRITES.hoard[0], s.x, { block: 0 }, frames[0].h + 1);
        this.fires.light(p.x, p.y, 34, 1.3, 0.6, 0.18);
      }
      if (chance(4, dt)) this.smoke(s.x + (Math.random() - 0.5) * frames[0].w, groundY(this.road, s.x) - Math.random() * frames[0].h);
    }
  }

  private drawBearer(j: Journey, dt: number): void {
    const b = j.bearer;
    if (b.fallen > 0) {
      this.place(SPRITES.bearerFallen[0], b.x, { flip: b.face < 0, burn: b.fallen < 0.6 ? 1 - b.fallen / 0.6 : 0 });
      return;
    }
    const striking = this.strikeTime > 0;
    const sprite = striking ? SPRITES.bearerStrike[0] : b.moving ? SPRITES.bearerWalk[Math.floor(this.walk * 9) % 2] : SPRITES.bearer[0];
    const torch = this.place(sprite, b.x, {
      flip: b.face < 0, crouch: !striking && (b.moving ? Math.floor(this.walk * 9) % 2 === 1 : Math.sin(this.time * 2.3 + 1) > 0.3),
      flash: b.mercy > CFG.STRUCK_MERCY - 0.12 && this.hurt > 0 ? 1 : 0,
    });
    // The Torch is the Bearer's life: its flame and its light are the only gauge in the world.
    const full = b.torch / CFG.TORCH_MAX, burst = this.burstTime / 0.45, f = 1 + 0.14 * wave(this.time, 3.7);
    this.fires.flame(torch.x, torch.y + 1.5, 5 + 9 * full + (striking ? 6 : 0), 1.7 + 1.2 * full + (striking ? 2.5 : 0));
    if (burst > 0) this.fires.flame(this.sx(b.x), this.sy(groundY(this.road, b.x)), 30 + 40 * (1 - burst), 14 + 30 * (1 - burst) * burst * 2);
    const power = (0.45 + 0.75 * full) * f * (striking ? 1.5 : 1);
    this.fires.lights.set([torch.x, torch.y - 4, (30 + 40 * full) * (1 + 0.04 * wave(this.time, 2)), 0], 4);
    this.fires.colours.set([1.75 * power, 0.86 * power, 0.3 * power], 3);
    if (chance(1 + 2 * full, dt)) this.sparks(b.x + b.face * 7, groundY(this.road, b.x) - 28, 1, 0.5);
  }

  private drawThrown(j: Journey): void {
    for (const f of j.thrown) {
      const way = Math.abs(f.to - f.from) || 1, k = clamp(Math.abs(f.x - f.from) / way, 0, 1);
      const x = this.sx(f.x), y = this.sy(groundY(this.road, f.x) - 24 + 14 * k - Math.sin(k * Math.PI) * Math.min(26, way * 0.18));
      this.fires.flame(x, y + 4, 12, 3.4);
      this.fires.light(x, y, 58, 1.8, 0.85, 0.28);
      this.sparks(f.x, y - this.horizon - this.viewY, 1, 0.35);
    }
  }

  private drawEmbers(j: Journey): void {
    const near = j.things.filter((t) => t.kind === 'ember' && this.inView(t.x, 10)).sort((p, q) => Math.abs(p.x - this.camX) - Math.abs(q.x - this.camX));
    for (const t of near) {
      if (t.kind !== 'ember') continue;
      const p = this.place(SPRITES[t.fire > 1 ? 'hoard' : 'ember'][0], t.x, { block: 0 }), glow = 0.75 + 0.25 * Math.sin(this.time * 2 + t.x);
      this.fires.light(p.x, p.y, 20 + t.fire * 3, glow, 0.42 * glow, 0.12 * glow);
    }
  }

  /** Marks what the buttons would act on, and where night will fall. */
  private drawSigns(j: Journey, forecast: Forecast): void {
    if (j.outcome !== 'travelling') return;
    const bob = Math.round(Math.sin(this.time * 4)), t = j.target;
    if (t) {
      const cart = t.kind === 'cart';
      this.place(SPRITES.marker[0], cart ? j.cart.x + 13 : t.x, { block: 0 }, (cart ? 28 : t.kind === 'hire' ? 28 : t.kind === 'chop' ? 16 : 22) + bob);
    }
    const aimed = j.shades.length && j.bearer.fallen <= 0 ? throwTarget(j) : null;
    if (aimed && Math.abs(aimed.x - j.bearer.x) > CFG.STRIKE.range) this.glowPixel(Math.round(aimed.x), shadeSprites(aimed.kind)[0].h + 5 + bob, 255, 120, 60, 255);
    if (forecast.duskX !== null && isTravelling(j) && this.inView(forecast.duskX)) {
      const x = Math.round(forecast.duskX), moon = this.place(SPRITES.moon[0], x, { block: 0 }, 44 + bob);
      for (let i = 2; i < 40; i += 5) this.glowPixel(x, i, 150, 150, 220, 90);
      this.fires.light(moon.x, moon.y + 4, 34, 0.3, 0.34, 0.75);
    }
  }

  private drawParticles(): void {
    const { albedo, data, w, h } = this.picture;
    for (const p of this.particles) {
      const x = Math.round(this.sx(p.x)), y = Math.round(this.sy(p.y)), age = p.life / p.max;
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      if (!p.smoke) {
        this.picture.put(x, y, 255, age < 0.35 ? 216 : age < 0.7 ? 138 : 70, age < 0.35 ? 102 : 42, albedo[(y * w + x) * 4 + 3], 0, 0, 0, 255 * (1 - age * 0.7));
      } else if (hash2(x + ((this.time * 6) | 0), y) > age && data[(y * w + x) * 4 + 3] === 0) {
        this.picture.put(x, y, 18, 13, 26, 0, 0, 0, 0, 0);
      }
    }
    for (const f of this.floating) {
      const fade = 1 - clamp((f.life - 0.8) / 0.5, 0, 1), left = Math.round(this.sx(f.x)) - f.text.length * 2, y0 = Math.round(this.sy(f.y));
      [...f.text].forEach((ch, i) => DIGITS[ch]?.forEach((row, dy) => {
        for (let dx = 0; dx < 3; dx++) if (row[dx] === '#') this.picture.put(left + i * 4 + dx, y0 + dy, f.colour[0], f.colour[1], f.colour[2], 0, 0, 0, 0, 255 * fade);
      }));
    }
  }

  private drawForeground(): void {
    const { w, h } = this.picture, from = Math.round(this.camX * 1.25) - (w >> 1);
    for (let x = 0; x < w; x++) {
      const at = from + x;
      const n = 2 + Math.round(2.5 * Math.sin(at * 0.21) + 2 * Math.sin(at * 0.57 + 2) + (hash2(at, 5) < 0.12 ? 5 : 0) + (hash2(at, 6) < 0.04 ? 9 : 0));
      for (let i = 0; i < n; i++) this.picture.put(x, h - 1 - i, 5, 5, 8, 0, 0, 0, 0, 0);
    }
  }
}

const shadeSprites = (kind: ShadeKind): Sprite[] => SPRITES[kind === 'lurker' ? 'prowler' : kind];
const format = (fire: number): string => String(Math.max(1, Math.round(fire)));
