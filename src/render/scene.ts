import { throwTarget } from '../sim/bearer.ts';
import { cartSpeed, isTravelling, lightRadius, type Forecast } from '../sim/cart.ts';
import { CFG } from '../sim/config.ts';
import { clamp, lerp } from '../sim/math.ts';
import { canSpend, LOW_TORCH } from '../sim/fire.ts';
import { barricadeHp, throwsStronger, torchSize } from '../sim/improvements.ts';
import { inLamplight, inLight } from '../sim/light.ts';
import { rainsOn } from '../sim/rain.ts';
import { heightAt, isSheltered, slopeAt } from '../sim/road.ts';
import type { Follower, FollowerKind, GameEvent, Journey, Shade, ShadeKind, Side, Stone } from '../sim/types.ts';
import type { Listener } from '../sound/score.ts';
import { frames, glowOf, sprite, type Pictures, type Point, type Sprite } from './art.ts';
import { Backdrop, groundY, lieOn } from './backdrop.ts';
import { Batch, type DrawOptions } from './batch.ts';
import { drawGlyph, dropGlyph, paintGlyphs } from './glyphs.ts';
import { FireList, Gpu, type View } from './gpu.ts';
import { boltOf, dropsOf, farOf, lookOf, sunAt, wetOf, windOf, type Look } from './look.ts';
import { placeOf, type ShelterPlan } from './places.ts';

interface Particle { kind: 'spark' | 'smoke' | 'steam'; x: number; y: number; vx: number; vy: number; wobble: number; seed: number; life: number; max: number; size?: number }
interface Floating { text: string; x: number; y: number; life: number; colour: [number, number, number] }
interface Flash { x: number; y: number; radius: number; life: number; max: number; power: number }
interface Remains { sprite: Sprite; x: number; flip: boolean; life: number; seed: number }
interface Pebble { from: number; to: number; life: number }
/** A piece of a stone that broke on the ground; `up` is how high it is. */
interface Shard { x: number; up: number; vx: number; vy: number; size: number; life: number }
/** What a photograph shows: the place on the Road in the middle of it, and how much of the Road, in world units. */
export interface Frame { x: number; wide: number }

/** A Throw in the air, and where it lands. */
const THROWN = { usual: { tall: 12, wide: 3.2, light: 84, sparks: 1 }, stronger: { tall: 21, wide: 6, light: 120, sparks: 3 } };
const LANDING = { usual: { sparks: 16, radius: 62, time: 0.35, power: 2.4 }, stronger: { sparks: 34, radius: 100, time: 0.5, power: 3.2 } };

const HOUSES = [[92, 0], [152, 1], [214, 2], [284, 0]] as const; // distance past the end of the Road, kind
const BEACON = 46;
const VIEW_HEIGHT = 200; // the screen is this many world units tall; a person is about 24
const PHOTO = { wide: 640, high: 360, ground: 0.86 }; // in pixels, and the share of it above the ground
const MAX_PIXELS = 3.7e6; // more than this costs a lot and shows little
const NEAR = 2.4; // people stand a little nearer to the viewer than the Cart
const WHEEL = 8.5;
const DROPS = 340, SPLASHES = 80; // of a whole Rain, on a view as wide as this:
const DROPS_WIDE = 400;
const DROP_LEAN = 0.16, BLOWN = 0.5; // how far a drop drifts for every unit it falls, and how much farther in the strongest gust

const OPENS = 11, OPEN = 0.72; // the near pier of a Shelter can be seen through, this much, for whoever is this near to being behind it
const AURA = 17; // how far from the flame of a sheltered Torch the drops go out

/** A Shelter in sight: its middle, the side on which its near pier stands, and the height of the ground its top is measured from. */
interface Roof { x: number; side: Side; floor: number }

const SHADES: Record<ShadeKind, { frames: Sprite[]; stride: number; tall: number; wide: number }> = {
  prowler: { frames: frames('prowler'), stride: 13, tall: 19, wide: 13 },
  lurker: { frames: frames('prowler'), stride: 13, tall: 19, wide: 13 },
  thief: { frames: frames('thief'), stride: 15, tall: 13, wide: 14 },
  brute: { frames: frames('brute'), stride: 13, tall: 34, wide: 20 },
  hurler: { frames: frames('hurler'), stride: 20, tall: 42, wide: 13 },
};
/** How a Hurler uses its long arms. `raise` ends before the stone leaves, so that the arm is seen waiting, all the way back; its first picture is the Hurler standing. */
const HURLER = {
  raise: frames('hurlerRaise'), raiseTime: 0.65, holds: 0.15, // from this moment there is a stone in its hand
  throw: frames('hurlerThrow'), throwTime: 0.5, lets: 0.1, // seconds into the throw when the stone leaves the hand
  stealTime: 0.7,
};
const STONE = sprite('stone0'), SHARD_TIME = 0.8;
const PEOPLE = {
  bearer: { still: sprite('bearer0'), walk: frames('bearerWalk'), stride: 23 },
  guard: { still: sprite('guard0'), walk: frames('guardWalk'), stride: 15.2 },
  slinger: { still: sprite('slinger0'), walk: frames('slingerWalk'), stride: 15.2 },
  lamplighter: { still: sprite('lamplighter0'), walk: frames('lamplighterWalk'), stride: 15.2 },
};
// How a Follower fights: it raises its weapon, holds it ready between blows (the sling
// keeps turning, that many times a second), and strikes from the moment the Shade is hit.
// A kind that does not fight, such as the Lamplighter, is not here.
interface Fight { raise: Sprite[]; hold: Sprite[]; turns: number; blow: Sprite[]; time: number }
const FIGHT: Partial<Record<FollowerKind, Fight>> = {
  guard: { raise: frames('guardReady'), hold: frames('guardAttack').slice(-1), turns: 0, blow: frames('guardAttack'), time: 0.42 },
  slinger: { raise: frames('slingerReady'), hold: frames('slingerWhirl'), turns: 2.4, blow: frames('slingerAttack'), time: 0.42 },
};
const RAISE_TIME = 0.22; // to bring a weapon up, or down again
const STRIKE_TIME = 0.34;
const LAMP_TIME = 0.8; // to light a Lamplighter's light at nightfall, or to put it out at dawn
const LIGHT_SPREAD = 1.9; // a light is drawn this much wider than it reaches, because it fades towards its edge
interface Stance { up: number; turn: number; blow: number } // weapon up 0..1, turns of the sling, seconds since the last blow
/** The frame at moment t (0..1) of an animation that runs once. */
const at = (all: Sprite[], t: number): Sprite => all[clamp(Math.floor(t * all.length), 0, all.length - 1)];
/** The frame at moment t of an animation that repeats every 1. */
const around = (all: Sprite[], t: number): Sprite => all[Math.floor((t - Math.floor(t)) * all.length) % all.length];
/** Things keep their own flame, whatever else is burning on screen. */
const flameSeed = (id: number): number => (id * 0.618) % 1;
const ease = (t: number): number => t * t * (3 - 2 * t);
/** How far a guard steps into its blow, 0..1. The same keys as `spear` in tools/art/people.py. */
const lunge = (t: number): number => (t < 0.15 ? 0.3 + 0.7 * ease(t / 0.15) : t < 0.4 ? 1 : 1 - ease((t - 0.4) / 0.6));
const STRIKE = frames('bearerStrike');

const wave = (t: number, seed: number): number =>
  0.5 * Math.sin(t * 11.3 + seed) + 0.3 * Math.sin(t * 17.7 + seed * 2.3) + 0.2 * Math.sin(t * 29.1 + seed * 5.1);
/** A number in 0..1 that looks like chance, but is always the same for the same two. */
const scatter = (a: number, b: number): number => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
const chance = (perSecond: number, dt: number): boolean => Math.random() < perSecond * dt;

/** Draws a Journey. Reads the simulation, never changes it. */
export class Scene {
  /** Share of the screen's own resolution that is drawn; lowered to keep slow devices smooth. */
  private sharpness = 1;
  private shown = { w: 0, h: 0, dpr: 0 }; // the size on screen that the resolution and the view were made for
  private readonly canvas: HTMLCanvasElement;
  private readonly gpu: Gpu;
  private readonly fires = new FireList();
  private readonly sprites = new Batch();
  private readonly overlay = new Batch();
  private readonly view: View = { w: 1, h: VIEW_HEIGHT, horizon: 0, camX: 0, camY: 0 };
  private backdrop: Backdrop;
  private road: Journey['road'];
  private shelter?: ShelterPlan; // how the Shelters of this Road look
  private groundAt: number; // share of the screen above the ground
  private camX = 0;
  private camY = 0;
  private lookAhead = 0;
  private time = 0;
  private walk = 0; // how far the Bearer has walked
  private lastBearerX = 0;
  private wheel = 0;
  private lastCartX = 0;
  private strikeTime = 0;
  private burstTime = 0;
  private hurt = 0;
  private feeding = 0; // 0..1, how strongly the Torch is drinking from the Cart's fire
  private hungry = false; // it has drunk enough to be worth a flash once it is full
  private spared = 0; // 0..1, how much the light shelters the Torch from a Rain that is falling
  private exposed = 1; // 0..1, how much of the Rain reaches the Cart: none under a Shelter
  private opened = new Map<number, number>(); // where a Shelter stands -> 0..1, how far its near pier can be seen through
  private soaked = 0; // 0..1, how much that Rain is burning the Torch down
  private aura: Point = { x: 0, y: 0 }; // the middle of the shelter, on screen
  private cartFire: Point = { x: 0, y: 0 }; // the heart of the Cart's fire, on screen
  private relit = 0; // seconds since the Village was relit
  private particles: Particle[] = [];
  private floating: Floating[] = [];
  private flashes: Flash[] = [];
  private remains: Remains[] = [];
  private pebbles: Pebble[] = [];
  private shards: Shard[] = [];
  private hitTimes = new Map<number, number>(); // Shade or Follower id -> flash time left
  private stances = new Map<number, Stance>(); // by Follower id
  private hurlers = new Map<number, { x: number; still: number; picture: Sprite }>(); // by Shade id; still: seconds since it last moved

  constructor(canvas: HTMLCanvasElement, pictures: Pictures, j: Journey, touch: boolean) {
    this.canvas = canvas;
    this.road = j.road;
    this.shelter = placeOf(j.village).shelter;
    this.groundAt = touch ? 0.7 : 0.76;
    this.backdrop = new Backdrop(j.village);
    this.gpu = new Gpu(canvas, pictures, paintGlyphs());
    this.reset(j);
    this.resize();
  }

  reset(j: Journey): void {
    if (this.road !== j.road) this.backdrop = new Backdrop(j.village);
    this.road = j.road;
    this.shelter = placeOf(j.village).shelter;
    this.camX = j.bearer.x;
    this.camY = heightAt(j.road, j.bearer.x);
    this.lastCartX = j.cart.x;
    this.lastBearerX = j.bearer.x;
    this.relit = this.strikeTime = this.burstTime = this.hurt = this.feeding = this.spared = this.soaked = 0;
    this.exposed = isSheltered(j.road, j.cart.x) ? 0 : 1;
    this.hungry = false;
    this.particles = [];
    this.floating = [];
    this.flashes = [];
    this.remains = [];
    this.pebbles = [];
    this.shards = [];
    this.hitTimes.clear();
    this.stances.clear();
    this.hurlers.clear();
    this.opened.clear();
  }

  setTouch(touch: boolean): void {
    this.groundAt = touch ? 0.7 : 0.76;
    this.resize();
  }

  /** Lowers the screen resolution by one step. Returns false when there is nothing left to give up. */
  save(): boolean {
    if (this.sharpness < 0.5) return false;
    this.sharpness *= 0.84;
    this.resize();
    return true;
  }

  /** The size the page really gives the scene. The window's own size can be out of date while a phone is being turned. */
  private measure(): { w: number; h: number; dpr: number } {
    return { w: Math.max(1, this.canvas.clientWidth), h: Math.max(1, this.canvas.clientHeight), dpr: Math.min(window.devicePixelRatio || 1, 2) };
  }
  /** Follows the size on screen at every frame: phones do not always announce that it changed, and the picture would stay stretched. */
  private fitScreen(): void {
    const { w, h, dpr } = this.measure();
    if (w !== this.shown.w || h !== this.shown.h || dpr !== this.shown.dpr) this.resize();
  }

  private resize(): void {
    this.shown = this.measure();
    const { w, h, dpr } = this.shown, k = Math.min(dpr, Math.sqrt(MAX_PIXELS / (w * h))) * this.sharpness;
    this.canvas.width = Math.max(1, Math.round(w * k));
    this.canvas.height = Math.max(1, Math.round(h * k));
    this.view.w = (VIEW_HEIGHT * w) / h;
    this.view.horizon = VIEW_HEIGHT * this.groundAt;
    this.gpu.resize(this.view.w, this.view.h);
  }

  /**
   * A still of a Journey, as large as PHOTO. It takes the place of what the Scene was showing, on a screen of its own size:
   * `reset` the Scene before the next frame, and nobody sees that it was away.
   */
  photograph(j: Journey, { x, wide }: Frame): HTMLCanvasElement {
    const { canvas, view } = this, scale = PHOTO.wide / wide, photo = document.createElement('canvas'), high = PHOTO.high / scale;
    this.fitScreen(); // or drawing would do it, and undo the size set here
    view.w = wide * 1.6; // some room around it, for what stands just outside
    canvas.width = Math.round(view.w * scale);
    canvas.height = Math.round(view.h * scale);
    this.gpu.resize(view.w, view.h);
    this.reset(j);
    this.camX = x;
    this.camY = heightAt(j.road, x);
    this.draw(j, { duskX: null, nights: 0 }, 0);
    Object.assign(photo, { width: PHOTO.wide, height: PHOTO.high });
    photo.getContext('2d')!.drawImage(canvas, (canvas.width - PHOTO.wide) / 2, (view.horizon - high * PHOTO.ground) * scale, PHOTO.wide, PHOTO.high, 0, 0, PHOTO.wide, PHOTO.high);
    this.resize();
    return photo;
  }

  get size(): string { return `${this.canvas.width}x${this.canvas.height}`; }
  /** The centre of the screen along the Road and how much of the Road the screen shows: where the game is heard from. */
  get listener(): Listener { return { x: this.camX, width: this.view.w }; }

  // ---------------------------------------------------------------- what just happened

  react(j: Journey, events: GameEvent[]): void {
    const y = (x: number): number => groundY(this.road, x);
    for (const e of events) {
      switch (e.type) {
        case 'gain': this.float(`+${format(e.fire)}`, e.x, y(e.x) - 30, [255, 190, 80]); this.sparks(e.x, y(e.x) - 4, 6, 0.6); break;
        case 'spend': this.float(`-${format(e.fire)}`, e.x, y(e.x) - 34, [255, 236, 200]); break;
        case 'steal': this.float(`-${format(e.fire)}`, e.x, y(e.x) - 62, [255, 70, 50]); break;
        case 'strike': this.strikeTime = STRIKE_TIME; this.sparks(e.x + e.face * 16, y(e.x) - 15, 7, 0.7, e.face * 45); break;
        case 'burst':
          this.burstTime = 0.45;
          this.flashes.push({ x: e.x, y: y(e.x) - 16, radius: 130, life: 0.5, max: 0.5, power: 3.2 });
          for (let i = 0; i < 44; i++) this.sparks(e.x, y(e.x) - 10, 1, 0.5, (i / 43 - 0.5) * 190);
          break;
        case 'throwLands': {
          const { sparks, radius, time, power } = throwsStronger(j) ? LANDING.stronger : LANDING.usual;
          this.sparks(e.x, y(e.x) - 10, sparks, 1);
          this.flashes.push({ x: e.x, y: y(e.x) - 10, radius, life: time, max: time, power });
          break;
        }
        case 'struck': this.hurt = 1; this.sparks(e.x, y(e.x) - 18, 10, 0.8); break;
        case 'fall': this.hurt = 1; for (let i = 0; i < 12; i++) this.smoke(e.x + (Math.random() - 0.5) * 12, y(e.x) - 12); break;
        case 'rise': this.flashes.push({ x: e.x, y: y(e.x) - 16, radius: 90, life: 0.6, max: 0.6, power: 2 }); this.sparks(e.x, y(e.x) - 10, 14, 1); break;
        case 'shadeHit': this.hitTimes.set(e.id, 0.14); break;
        case 'shadeDies': case 'shadeBurns': {
          this.remains.push({ sprite: this.lastSeen(e.kind, e.x), x: e.x, flip: e.x > j.cart.x, life: 0, seed: (e.x * 0.37) % 1 });
          this.sparks(e.x, y(e.x) - 8, e.type === 'shadeBurns' ? 8 : 5, 0.7);
          break;
        }
        case 'lurkerWakes': for (let i = 0; i < 10; i++) this.smoke(e.x + (Math.random() - 0.5) * 16, y(e.x) - 6); break;
        case 'stoneLands':
          for (let i = 0; i < 12; i++) this.steam(e.x + (Math.random() - 0.5) * 12, y(e.x) - 2, 0.7);
          for (let i = 0; i < 7; i++) this.shards.push({ x: e.x, up: 2, vx: (i - 3) * 9 + (Math.random() - 0.5) * 8, vy: 26 + Math.random() * 26, size: 0.25 + Math.random() * 0.25, life: 0 });
          break;
        case 'followerHit': this.hitTimes.set(e.id, 0.14); break;
        case 'followerAttacks': this.stances.set(e.id, { up: 1, turn: 0, blow: 0 }); if (e.kind === 'slinger') this.pebbles.push({ from: e.x, to: e.to, life: 0 }); break;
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
        kind: 'spark', x: x + (r() - 0.5) * 5, y: y + (r() - 0.5) * 4, vx: (r() - 0.5) * 22 * power + drift * (0.5 + r()), vy: -(12 + r() * 26) * power,
        wobble: 7, seed: r() * 9, life: 0, max: 0.35 + r() * 0.8 * Math.max(0.6, power),
      });
    }
  }
  private smoke(x: number, y: number): void {
    const r = Math.random;
    this.particles.push({ kind: 'smoke', x, y, vx: (r() - 0.5) * 3, vy: -(4 + r() * 5), wobble: 3, seed: r() * 9, life: 0, max: 0.8 + r() * 1.2 });
  }

  /** What a drop leaves when it falls into a fire. */
  private steam(x: number, y: number, size = 1): void {
    const r = Math.random;
    this.particles.push({ kind: 'steam', x, y, vx: (r() - 0.5) * 16, vy: -(16 + r() * 20), wobble: 6, seed: r() * 9, life: 0, max: 0.7 + r() * 0.9, size });
  }

  // ---------------------------------------------------------------- one frame

  draw(j: Journey, forecast: Forecast, dt: number): void {
    this.fitScreen();
    this.time += dt;
    this.advance(j, dt);
    const { sprites, overlay, fires, view } = this, look = lookOf(j), drops = dropsOf(j);
    const gust = windOf(j) * (0.55 + 0.3 * Math.sin(this.time * 1.9) + 0.15 * Math.sin(this.time * 4.3 + 1)); // it comes and goes
    view.camX = this.camX;
    view.camY = this.camY;
    sprites.clear();
    overlay.clear();
    fires.clear();
    for (const f of this.flashes) {
      const k = (f.life / f.max) * f.power;
      fires.light(this.sx(f.x), this.sy(f.y), f.radius * 1.3, 1.7 * k, 0.75 * k, 0.24 * k);
    }
    this.backdrop.drawBehind(sprites, view);
    this.drawVillage(j);
    this.drawShelters('far');
    this.backdrop.drawGround(sprites, view);
    this.drawThings(j, dt);
    this.drawCamp(j);
    const hiss = drops ** 3 * this.exposed; // it begins and ends little by little
    this.drawCart(j, hiss, dt);
    this.drawShades(j, dt);
    this.drawFollowers(j); // in front of the Shades, so that their blows can be seen
    this.drawBearer(j, dt);
    this.drawThrown(j);
    this.drawStones(j);
    this.drawEmbers(j);
    this.drawShelters('near');
    this.backdrop.drawFront(sprites, view);
    this.drawSigns(j, forecast);
    this.drawParticles(look);
    if (drops > 0) this.drawRain(drops, gust, look);
    const [power, place] = boltOf(j);
    // the moon crosses its part of the sky once per Journey
    const { moon: m, fog } = placeOf(j.village), moon = [view.w * (m.x + m.way * clamp(j.cart.x / j.road.length, 0, 1)), m.y, m.radius] as const, [east, up] = sunAt(j);
    this.gpu.draw(sprites, overlay, fires, view, { time: this.time, hurt: this.hurt * 0.8, fog: 0.5 * fog * look.mist[0] ** 1.5, smoke: j.load > 0 ? (0.35 + 0.65 * clamp(j.load / 30, 0, 1)) * (1 + 0.9 * hiss) : 0, drops, wet: wetOf(j), gust, far: farOf(j), bolt: [power, view.w * place], look, moon, sun: [view.w * east, view.horizon * up, 6.5] });
  }

  private sx(x: number): number { return x - this.camX + this.view.w / 2; }
  private sy(y: number): number { return y + this.camY + this.view.horizon; }
  private inView(x: number, margin = 40): boolean { return Math.abs(x - this.camX) < this.view.w / 2 + margin; }
  private place(s: Sprite, x: number, o?: DrawOptions, raise = 0, point?: string): Point {
    return this.sprites.sprite(s, this.sx(x), this.sy(groundY(this.road, x) - raise), o, point);
  }
  /** The part of a sprite that shines by itself. */
  private shine(s: Sprite, x: number, glow: number, o: DrawOptions = {}, raise = 0): void {
    const g = glowOf(s);
    if (g && glow > 0) this.place(g, x, { ...o, glow, block: 0, flash: 0 }, raise);
  }
  /** Darkens the ground under whatever stands on it. */
  private shadow(x: number, wide: number, raise = -NEAR): void {
    const s = sprite('shadow');
    this.sprites.sprite(s, this.sx(x), this.sy(groundY(this.road, x) - raise), { scale: wide, squash: 0.2, slope: slopeAt(this.road, x) * 5 });
  }
  private shadeFrame(kind: ShadeKind, x: number): Sprite {
    return around(SHADES[kind].frames, x / SHADES[kind].stride);
  }
  /** How a Shade that is gone looked. Only a Hurler does more than walk: it burns with its arm where it was. */
  private lastSeen(kind: ShadeKind, x: number): Sprite {
    const seen = kind === 'hurler' ? [...this.hurlers.values()].find((h) => Math.abs(h.x - x) < 4) : undefined;
    return seen?.picture ?? this.shadeFrame(kind, x);
  }
  /** A Hurler with a stone in its hand comes out of the dark, so that its arm is seen going back; it sinks into it again after the throw. */
  private paleness(s: Shade): number {
    return Math.max(0.2, s.arm > 0 ? ease(clamp(s.arm / HURLER.raiseTime, 0, 1)) : 1 - (CFG.SHADES.hurler.rate - s.cooldown) / HURLER.throwTime);
  }
  /** `stands`: it has not moved for a while. */
  private hurlerFrame(j: Journey, s: Shade, stands: boolean): Sprite {
    const { rate, stealRate } = CFG.SHADES.hurler, { raise, raiseTime, throwTime, stealTime } = HURLER, thrown = rate - s.cooldown, stole = stealRate - s.cooldown;
    if (s.arm > 0) return at(raise, s.arm / raiseTime);
    if (thrown < throwTime) return at(HURLER.throw, thrown / throwTime);
    // it steals with the end of a throw, there and back: its hand goes down into the Cart
    if (stole < stealTime && Math.abs(j.cart.x - s.x) < CFG.STEAL_RANGE) return at(HURLER.throw, 1 - 0.55 * Math.sin((Math.PI * stole) / stealTime));
    return stands ? raise[0] : this.shadeFrame('hurler', s.x * s.face);
  }

  private advance(j: Journey, dt: number): void {
    const b = j.bearer, focus = b.fallen > 0 ? j.cart.x : b.x;
    this.lookAhead += ((b.fallen > 0 ? 0 : b.face * 16) - this.lookAhead) * (1 - Math.exp(-dt * 1.6));
    this.camX += (focus + this.lookAhead - this.camX) * (1 - Math.exp(-dt * 7));
    let height = 0;
    for (let d = -90; d <= 90; d += 30) height += heightAt(this.road, this.camX + d) / 7;
    this.camY += (height - this.camY) * (1 - Math.exp(-dt * 4));

    this.walk = b.moving ? this.walk + Math.min(4, Math.abs(b.x - this.lastBearerX)) : 0; // every walk starts with the legs together
    this.lastBearerX = b.x;
    this.wheel += (j.cart.x - this.lastCartX) / WHEEL;
    this.lastCartX = j.cart.x;
    this.strikeTime = Math.max(0, this.strikeTime - dt);
    this.burstTime = Math.max(0, this.burstTime - dt);
    this.hurt = Math.max(0, this.hurt - dt * 2.5);
    // the same conditions as in updateBearer
    const missing = torchSize(j) - b.torch, drinks = b.fallen <= 0 && j.outcome === 'travelling' && j.load > 1 && missing > 0.02 && Math.abs(b.x - j.cart.x) < CFG.TORCH_REFILL_RANGE;
    this.feeding = clamp(this.feeding + (drinks ? dt / 0.2 : -dt / 0.3), 0, 1);
    this.exposed = clamp(this.exposed + (isSheltered(j.road, j.cart.x) ? -dt : dt) / 0.5, 0, 1);
    const rained = rainsOn(j, b.x) && b.fallen <= 0 && j.outcome === 'travelling', safe = inLight(j, b.x) || Math.abs(b.x - j.cart.x) < CFG.TORCH_REFILL_RANGE;
    this.spared = clamp(this.spared + (rained && safe ? dt : -dt) / 0.35, 0, 1);
    this.soaked = clamp(this.soaked + (rained && !safe ? dt : -dt) / 0.35, 0, 1);
    const pierAt = this.shelter?.near?.at;
    if (pierAt !== undefined) for (const { x, side } of this.shelters()) {
      const pier = x + side * pierAt, behind = [b, ...j.shades, ...j.followers, ...j.things.filter((t) => t.kind === 'wanderer')].some((who) => Math.abs(who.x - pier) < OPENS);
      this.opened.set(x, clamp((this.opened.get(x) ?? 0) + (behind ? dt : -dt) / 0.25, 0, 1));
    }
    if (drinks && missing > 0.8) this.hungry = true;
    if (this.hungry && missing <= 0.02) {
      this.hungry = false;
      const y = groundY(this.road, b.x) - 30;
      this.flashes.push({ x: b.x + b.face * 4, y, radius: 60, life: 0.4, max: 0.4, power: 1.8 });
      this.sparks(b.x + b.face * 4, y, 16, 1);
    }
    if (j.outcome === 'arrived') this.relit += dt;
    const before = this.hurlers;
    this.hurlers = new Map(j.shades.filter((s) => s.kind === 'hurler').map((s) => {
      const was = before.get(s.id), still = !was ? 1 : was.x === s.x ? was.still + dt : 0;
      return [s.id, { x: s.x, still, picture: this.hurlerFrame(j, s, still > 0.1) }]; // a screen can draw more often than the Journey steps
    }));
    for (const [id, t] of this.hitTimes) { if (t <= dt) this.hitTimes.delete(id); else this.hitTimes.set(id, t - dt); }
    for (const f of j.followers) {
      const s = this.stances.get(f.id) ?? { up: 0, turn: 0, blow: Infinity }, fight = FIGHT[f.kind];
      if (!fight) continue;
      s.blow += dt;
      if (s.blow >= fight.time) {
        if (s.up === 1) s.turn += dt * fight.turns;
        s.up = clamp(s.up + (f.aiming && !f.moving ? dt : -dt) / RAISE_TIME, 0, 1);
        if (s.up < 1) s.turn = 0;
      }
      this.stances.set(f.id, s);
    }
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
    for (const p of this.shards) { p.life += dt; p.x += p.vx * dt; p.up = Math.max(0.5, p.up + p.vy * dt); p.vy -= 140 * dt; }
    this.shards = this.shards.filter((p) => p.life < SHARD_TIME);
  }

  private drawVillage(j: Journey): void {
    const end = j.road.length;
    if (!this.inView(end + 165, 190)) return;
    HOUSES.forEach(([at, kind], i) => {
      const x = end + at, house = sprite(`house${kind}`), o: DrawOptions = { flip: i % 2 === 1, haze: 0.06, mist: 0.1, seed: 1 };
      const lit = clamp((this.relit - 0.9 - i * 0.45) * 2, 0, 1), light = this.place(house, x, o, 2);
      if (lit > 0) {
        this.shine(house, x, 1.1 * lit, o, 2);
        const w = house.points.light;
        this.fires.light(light.x + (o.flip ? -w.x : w.x), light.y + w.y + 3, 74, 1.3 * lit, 0.62 * lit, 0.2 * lit);
      }
    });
    this.shadow(end + BEACON, 22);
    const flame = this.place(sprite('beacon'), end + BEACON, { block: 0.15 }, -1), k = clamp(this.relit / 1.2, 0, 1);
    if (k > 0) {
      this.fires.flame(flame.x, flame.y + 1, 44 * k, 8);
      this.fires.light(flame.x, flame.y - 12, 260 * k, 3.6 * k, 1.6 * k, 0.5 * k);
    }
  }

  /** The Shelters in sight. The side changes from one to the next; the whole of one stands as high as its near pier, if it has any. */
  private shelters(): Roof[] {
    const pier = this.shelter?.near?.at ?? 0;
    return this.road.shelters.map((x, i): Roof => {
      const side = i % 2 ? -1 : 1;
      return { x, side, floor: groundY(this.road, x + side * pier) };
    }).filter(({ x }) => this.inView(x));
  }

  /** The far side goes behind the ground, which hides its feet; the near one, if there is one, in front of whoever passes under it. */
  private drawShelters(part: 'far' | 'near'): void {
    if (!this.shelter) return;
    const { far, near } = this.shelter;
    for (const { x, side, floor } of this.shelters()) {
      const flip = side < 0, level = groundY(this.road, x) - floor;
      if (part === 'far') { this.place(sprite(far), x, { flip, haze: 0.05, mist: 0.1, block: 0.1, seed: 1 }, level); continue; }
      if (!near) continue;
      this.place(sprite(near.stump), x - side * near.at, { flip });
      this.place(sprite(near.pier), x, { flip, shade: 0.8, open: OPEN * ease(this.opened.get(x) ?? 0) }, level);
    }
  }

  private drawThings(j: Journey, dt: number): void {
    const wood = sprite('wood'), lantern = sprite('lantern'), { bare } = placeOf(j.village), hiding = sprite(bare ? 'rock1' : 'bush0'); // a Lurker hides behind what is common there
    for (const t of j.things) {
      if (!this.inView(t.x)) continue;
      if (t.kind === 'wood') { this.shadow(t.x, 24); this.place(wood, t.x, { block: 0.4 }); }
      if (t.kind === 'wanderer') {
        this.shadow(t.x, 13);
        this.place(PEOPLE[t.follower].still, t.x, { flip: j.bearer.x < t.x, squash: this.breath(t.x), shade: 0.85, block: 0.4 }, -NEAR);
        // no Fire of their own, only a cold lantern
        const p = this.place(lantern, t.x - 11, { block: 0 }, -NEAR), glow = 0.9 + 0.1 * wave(this.time, t.x);
        this.shine(lantern, t.x - 11, 1.2 * glow, {}, -NEAR);
        this.fires.light(p.x, p.y, 46, 0.34 * glow, 0.62 * glow, 1.0 * glow);
      }
      if (t.kind === 'lurker') {
        const blink = Math.sin(this.time * 0.9 + t.x) > -0.75;
        this.shadow(t.x, 26);
        if (blink) for (const dx of [-0.9, 0.9]) drawGlyph(this.overlay, 'dot', this.sx(t.x + dx), this.sy(groundY(this.road, t.x) - 7), 1.7, 1.5, 0.9, 0.93, 1, 0.9, 0);
        this.place(hiding, t.x, bare ? { block: 0.3, shade: 0.85, bare: true, slope: lieOn(this.road, t.x, hiding.w).slope } : { block: 0.3, shade: 0.6 }, -NEAR);
        if (chance(1.4, dt)) this.smoke(t.x + (Math.random() - 0.5) * 14, groundY(this.road, t.x) - 5);
      }
    }
  }

  private breath(seed: number): number { return 1 - 0.009 * (1 + Math.sin(this.time * 2 + seed)); }

  private drawCamp(j: Journey): void {
    const stakes = sprite('barricade');
    for (const b of j.barricades) {
      const worn = 1 - b.hp / barricadeHp(j);
      this.shadow(b.x, 24);
      const top = this.place(stakes, b.x, { flip: b.side < 0, shade: 1 - worn * 0.5, block: 0.35, squash: 1 - worn * 0.22 }, -1);
      const f = 1 + 0.14 * wave(this.time, b.x);
      this.fires.flame(top.x, top.y + 1.5, 10, 2);
      this.fires.light(top.x, top.y - 3, 70, 1.3 * f, 0.58 * f, 0.18 * f);
    }
    // where a barricade could stand
    if (!isTravelling(j)) for (const side of [-1, 1] as Side[]) {
      if (j.barricades.some((b) => b.side === side)) continue;
      const x = j.cart.x + side * CFG.BARRICADE.distance, pulse = 0.5 + 0.5 * Math.sin(this.time * 3), can = canSpend(j, CFG.BARRICADE.cost) ? 1 : 0.45;
      this.place(stakes, x, { flip: side < 0, ghost: (0.42 + 0.2 * pulse) * can, glow: 0.35 * can }, -1);
      this.glint(x, -1, 46, 1, 0.55, 0.2, (0.3 + 0.2 * pulse) * can);
      if (j.target?.id !== `b${side}`) drawGlyph(this.overlay, 'hammer', this.sx(x), this.sy(groundY(this.road, x) - 24 - pulse * 1.5), 10, 10, 0.98, 0.8, 0.48, 0.95 * can, 1);
    }
  }

  /** A small light that only marks a place. */
  private glint(x: number, raise: number, size: number, r: number, g: number, b: number, alpha: number): void {
    drawGlyph(this.overlay, 'dot', this.sx(x), this.sy(groundY(this.road, x) - raise), size, size * 0.6, r, g, b, alpha, 0);
  }

  /** `hiss` is how much the Rain troubles its fire, 0..1. */
  private drawCart(j: Journey, hiss: number, dt: number): void {
    const load = clamp(j.load / CFG.HEAVY_AT, 0, 1), rolling = isTravelling(j) && j.outcome === 'travelling';
    const cart = sprite('cart'), wheel = sprite('wheel'), x = j.cart.x, slope = slopeAt(j.road, x);
    const jolt = rolling ? 0.22 * Math.sin(x * 1.1) * Math.sin(x * 0.37) : 0, near = cart.points.near.y, far = cart.points.far.y;
    this.shadow(x, 66, 0);
    this.shadow(x + 2, 46, 0);
    // both axles stand on the ground, the bed rests on the axles
    const axle = (dx: number, height: number): void => { this.place(wheel, x + dx, { turn: this.wheel, block: 0.1, shade: height === far ? 0.45 : 1 }, -height); };
    axle(-8, far);
    axle(15, far);
    const fire = this.place(cart, x, { slope, block: 0.07 }, jolt);
    if (j.load > 0) this.shine(cart, x, (0.45 + 0.75 * load) * (1 + 0.12 * wave(this.time, 4)), { slope }, jolt);
    axle(-11.5, near);
    axle(11.5, near);
    if (j.load <= 0) return;
    const stoked = j.cart.stoke > 0 && rolling ? 1 : 0;
    const height = (15 + 34 * Math.sqrt(load)) * (1 + 0.06 * wave(this.time * 0.6, 1)) * (1 + 0.3 * stoked) * (1 + 0.1 * hiss * wave(this.time * 1.7, 6)), wide = 5 + 8 * Math.sqrt(load) + stoked;
    this.fires.setFlame(0, fire.x, fire.y + 1.5, height, wide);
    this.cartFire = { x: fire.x, y: fire.y - height * 0.3 };
    const f = (0.75 + 0.75 * load) * (1 + 0.09 * wave(this.time, 0)) * (1 + 0.25 * stoked), radius = lightRadius(j) * LIGHT_SPREAD * (1 + 0.025 * wave(this.time, 5));
    this.fires.setLight(0, fire.x + wave(this.time, 9), fire.y - height * 0.3, radius, 4.1 * f, 1.95 * f, 0.72 * f);
    const y = fire.y - this.view.horizon - this.camY;
    if (chance(7 + 22 * load + 40 * stoked, dt)) this.sparks(x + (Math.random() - 0.5) * wide * 1.4, y - height * 0.35, 1, 0.8 + load * 0.9, -cartSpeed(j) * stoked);
    if (hiss > 0 && chance((14 + 16 * load) * hiss, dt)) this.steam(x + (Math.random() - 0.5) * wide * 2.6, y - Math.random() * height * 0.3);
    // the edge of the light, where the Torch starts to burn down
    for (const side of [-1, 1]) {
      const edge = x + side * lightRadius(j);
      if (!inLamplight(j, edge)) this.glint(edge, 0, 7, 1, 0.55, 0.2, 0.55);
    }
  }

  private followerPose(f: Follower): { picture: Sprite; lunge: number } {
    const who = PEOPLE[f.kind], fight = FIGHT[f.kind], s = this.stances.get(f.id), reach = f.kind === 'guard' ? 6.5 : 0, back = f.kind === 'guard' ? -4 : 0;
    if (fight && s && s.blow < fight.time) return { picture: at(fight.blow, s.blow / fight.time), lunge: back + reach * lunge(s.blow / fight.time) };
    if (f.moving) return { picture: around(who.walk, (f.x * f.face) / who.stride), lunge: 0 };
    if (!fight || !s || s.up === 0) return { picture: who.still, lunge: 0 };
    return { picture: s.up < 1 ? at(fight.raise, s.up) : around(fight.hold, s.turn), lunge: back * ease(s.up) };
  }

  private drawFollowers(j: Journey): void {
    for (const f of j.followers) {
      const { picture, lunge } = this.followerPose(f), x = f.x + f.face * lunge, stance: DrawOptions = { flip: f.face < 0, squash: f.moving ? 1 : this.breath(f.id) };
      this.shadow(x, 13);
      const hand = this.place(picture, x, {
        ...stance, flash: this.hitTimes.has(f.id) ? 1 : 0, block: 0.4,
        shade: 0.6 + 0.4 * clamp(f.hp / CFG.FOLLOWERS[f.kind].hp, 0, 1),
      }, -NEAR);
      if (f.kind === 'lamplighter') this.drawLamp(j, f, picture, hand, stance);
    }
    for (const p of this.pebbles) {
      const x = p.from + (p.to - p.from) * p.life, arc = Math.sin(p.life * Math.PI) * Math.abs(p.to - p.from) * 0.12;
      drawGlyph(this.overlay, 'dot', this.sx(x), this.sy(groundY(this.road, x) - 14 - arc), 2.6, 2.2, 0.5, 0.48, 0.45, 1, 1);
    }
  }

  /** The light of a Lamplighter, as wide as its effect; `lantern` is the middle of the lantern on screen. */
  private drawLamp(j: Journey, f: Follower, picture: Sprite, lantern: Point, stance: DrawOptions): void {
    const since = clamp(j.clock / LAMP_TIME, 0, 1), k = (j.phase === 'night' ? since : j.day > 1 ? 1 - since : 0) * (1 + 0.05 * wave(this.time, f.id * 2.1));
    if (k <= 0) return;
    const { reach } = CFG.LAMPLIGHT;
    this.shine(picture, f.x, 1.2 * k, stance, -NEAR);
    this.fires.light(lantern.x, lantern.y, reach * LIGHT_SPREAD, 3.4 * k, 2.1 * k, 0.9 * k);
    for (const side of [-1, 1]) this.glint(f.x + side * reach, 0, 7, 1, 0.75, 0.35, 0.55 * k);
  }

  private drawShades(j: Journey, dt: number): void {
    for (const r of this.remains) {
      this.place(r.sprite, r.x, { flip: r.flip, burn: Math.max(0.01, r.life), seed: r.seed }, -NEAR);
      if (chance(26, dt)) this.sparks(r.x + (Math.random() - 0.5) * r.sprite.w * 0.6, groundY(this.road, r.x) - Math.random() * r.sprite.h, 1, 0.6);
    }
    for (const s of j.shades) {
      if (!this.inView(s.x)) continue;
      const kind = SHADES[s.kind], biting = s.kind !== 'hurler' && s.cooldown > CFG.SHADES[s.kind].rate - 0.15 && s.loot === 0 ? s.face * 3 : 0;
      const pale = s.kind === 'hurler' ? this.paleness(s) : 0, picture = this.hurlers.get(s.id)?.picture ?? this.shadeFrame(s.kind, s.x * s.face), o: DrawOptions = { flip: s.face < 0, squash: 1 - 0.018 * (1 + Math.sin(this.time * 3.1 + s.id * 1.7)) };
      this.shadow(s.x, kind.wide * 1.15);
      const hand = this.place(picture, s.x + biting, { ...o, shade: 1.9, glow: 0.42 * pale, block: 0.6, flash: this.hitTimes.has(s.id) ? 1 : 0 }, -NEAR, 'hand');
      this.shine(picture, s.x + biting, 1.5, o, -NEAR);
      if (s.arm > HURLER.holds) this.drawStone(hand, 0, pale);
      // their eyes are the first thing to be seen in the dark
      const eyes = glowOf(picture), red = s.kind === 'brute';
      if (eyes) {
        const x = this.sx(s.x + biting + s.face * (eyes.x + eyes.w / 2)), y = this.sy(groundY(this.road, s.x + biting) + NEAR + (eyes.y + eyes.h / 2) * o.squash!);
        drawGlyph(this.overlay, 'dot', x, y, 2.2, 1.8, 1, red ? 0.5 : 0.95, red ? 0.25 : 0.9, 1, 0);
        drawGlyph(this.overlay, 'dot', x, y, 7, 6, red ? 1 : 0.6, red ? 0.25 : 0.7, red ? 0.1 : 0.9, 0.22, 0);
      }
      if (s.loot > 0) {
        const hoard = sprite('hoard'), raise = kind.tall - 1, p = this.place(hoard, s.x, { scale: 0.8 }, raise);
        this.shine(hoard, s.x, 1.3, { scale: 0.8 }, raise);
        this.fires.flame(p.x, p.y + 1, 10, 2.7, flameSeed(s.id));
        this.fires.light(p.x, p.y, 54, 1.7, 0.72, 0.2);
      }
      if (chance(5, dt)) this.smoke(s.x + (Math.random() - 0.5) * kind.wide, groundY(this.road, s.x) - Math.random() * kind.tall);
    }
  }

  /** `glow` is how much it stands out from the dark, 0..1. */
  private drawStone({ x, y }: Point, turn: number, glow: number): void {
    this.sprites.sprite(STONE, x, y, { turn, glow: 0.16 * glow });
    drawGlyph(this.overlay, 'dot', x, y, 17, 17, 0.55, 0.68, 0.95, 0.3 * glow, 0);
  }
  /** Where a stone is, on screen, so many seconds after it was hurled: in the hand at first, then in an arc. */
  private stoneAt(stone: Stone, time: number): Point {
    const { lets, throwTime } = HURLER, dir = stone.to < stone.from ? -1 : 1, hand = at(HURLER.throw, Math.min(time, lets) / throwTime).points.hand;
    const x = stone.from + dir * hand.x, y = groundY(this.road, stone.from) + NEAR + hand.y, k = clamp((time - lets) / (CFG.HURL.flight - lets), 0, 1);
    return { x: this.sx(lerp(x, stone.to, k)), y: this.sy(lerp(y, groundY(this.road, stone.to) + NEAR - 2, k) - Math.sin(k * Math.PI) * 26) };
  }
  /** Every stone in the air with its trail, and a pale mark on the ground that closes on the place where it will land. */
  private drawStones(j: Journey): void {
    for (const p of this.shards) this.place(STONE, p.x, { scale: p.size, turn: p.life * p.vx * 0.4, glow: 0.12 * (1 - p.life / SHARD_TIME) }, p.up - NEAR);
    for (const stone of j.stones) {
      const k = clamp(stone.time / CFG.HURL.flight, 0, 1);
      for (let i = 1; i <= 12; i++) {
        const time = stone.time - i * 0.022;
        if (time < HURLER.lets) break; // it leaves no trail in the hand
        const p = this.stoneAt(stone, time), size = 6 - 0.3 * i;
        drawGlyph(this.overlay, 'dot', p.x, p.y, size, size, 0.55, 0.68, 0.95, 0.26 * (1 - i / 13), 0);
      }
      this.drawStone(this.stoneAt(stone, stone.time), stone.time * 9 * (stone.to < stone.from ? -1 : 1), 1);
      for (const side of [-1, 1]) this.glint(stone.to + side * (CFG.HURL.hits + 14 * (1 - k)), -NEAR, 10, 0.6, 0.72, 1, 0.55 + 0.45 * k);
      this.glint(stone.to, -NEAR, 2 * CFG.HURL.hits, 0.6, 0.72, 1, 0.6 * k);
    }
  }

  private drawBearer(j: Journey, dt: number): void {
    const b = j.bearer;
    this.shadow(b.x, b.fallen > 0 ? 30 : 14);
    if (b.fallen > 0) {
      this.place(sprite('bearerFallen0'), b.x, { flip: b.face < 0, burn: b.fallen < 0.6 ? 1 - b.fallen / 0.6 : 0 }, -NEAR);
      return;
    }
    const striking = this.strikeTime > 0, { walk, still, stride } = PEOPLE.bearer;
    const picture = striking ? at(STRIKE, 1 - this.strikeTime / STRIKE_TIME) : b.moving ? around(walk, this.walk / stride) : still;
    const torch = this.place(picture, b.x, {
      flip: b.face < 0, squash: b.moving || striking ? 1 : this.breath(1), block: 0.4,
      flash: b.mercy > CFG.STRUCK_MERCY - 0.12 && this.hurt > 0 ? 1 : 0,
    }, -NEAR);
    // The Torch is the Bearer's life: its flame and its light are the only gauge in the world.
    // The flame is as long as the life that is left; near the end it also sputters and smokes.
    // Measured against the ordinary Torch: a larger one goes past 1, and is seen to burn higher.
    const full = b.torch / CFG.TORCH_MAX, dying = clamp(1 - b.torch / LOW_TORCH, 0, 1), burst = this.burstTime / 0.45;
    const f = 1 + (0.1 + 0.3 * dying + 0.25 * this.soaked) * wave(this.time, 3.7), swing = striking ? Math.sin(Math.PI * (this.strikeTime / STRIKE_TIME)) : 0;
    this.fires.flame(torch.x, torch.y + 1.2, (2 + 18 * full) * (1 + (0.25 * dying + 0.3 * this.soaked) * wave(this.time, 1.3)) + 5 * swing * full, 0.8 + 1.5 * full + 1.5 * swing * full);
    drawGlyph(this.overlay, 'dot', torch.x, torch.y, 7, 7, 1, 0.42, 0.1, 0.5 * f, 0); // embers: still alive, however short the flame
    if (chance(5 * dying * (1 - this.feeding), dt)) this.smoke(b.x + b.face * 4, groundY(this.road, b.x) - 31);
    if (this.soaked > 0 && chance(16 * this.soaked, dt)) this.steam(b.x + b.face * 4 + (Math.random() - 0.5) * 5, groundY(this.road, b.x) - 30 - Math.random() * 8 * full, 0.5);
    this.aura = { x: torch.x, y: torch.y - 6 };
    if (this.spared > 0) this.drawAura();
    if (this.feeding > 0 && j.load > 0) this.drawFeeding({ x: torch.x, y: torch.y - 2 - 4 * full });
    if (burst > 0) this.fires.flame(this.sx(b.x), this.sy(groundY(this.road, b.x) + NEAR), 30 + 40 * (1 - burst), 14 + 30 * (1 - burst) * burst * 2);
    const power = (0.3 + 1.0 * full) * f * (1 + 0.5 * swing);
    this.fires.setLight(1, torch.x, torch.y - 4, (34 + 72 * full) * (1 + 0.04 * wave(this.time, 2)), 2.4 * power, 1.15 * power, 0.42 * power);
    if (chance(1.5 + 3 * full, dt)) this.sparks(b.x + b.face * 4, groundY(this.road, b.x) - 28, 1, 0.5);
  }

  /** A dome of warm air over a Torch that the light shelters from the Rain. The drops go out against it: see drawRain. */
  private drawAura(): void {
    const { x, y } = this.aura, count = 60, k = ease(this.spared), r = AURA * (0.7 + 0.3 * k);
    drawGlyph(this.overlay, 'dot', x, y, r * 3, r * 3, 1, 0.55, 0.2, 0.26 * k, 0);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2, up = Math.max(0, 0.35 - 0.65 * Math.cos(a)); // only above, where the drops come from
      const show = k * 0.17 * up * (0.8 + 0.2 * Math.sin(a * 5 + this.time * 3));
      drawGlyph(this.overlay, 'dot', x + Math.sin(a) * r, y + Math.cos(a) * r, 11, 11, 1, 0.68, 0.32, show, 0.1);
    }
  }

  /** Two tongues of fire leave the Cart, twist around each other and are sucked into the Torch. */
  private drawFeeding(torch: Point): void {
    const from = this.cartFire, k = ease(this.feeding), count = 60, apart = torch.x - from.x;
    // the way is an arch; close to the Cart it swings out to the side, or the big fire would hide it
    const aside = Math.max(0, 30 - Math.abs(apart)) * 1.7 * clamp(apart / 7, -1, 1);
    const mid = { x: (from.x + torch.x) / 2 + aside, y: Math.min(from.y, torch.y) - 16 };
    const way = (s: number, twist: number): Point => {
      const a = (1 - s) * (1 - s), b = 2 * s * (1 - s), c = s * s, turn = twist * Math.sin(s * 9 - this.time * 9) * 3.4 * Math.sin(Math.PI * s);
      return { x: a * from.x + b * mid.x + c * torch.x + turn * 0.5, y: a * from.y + b * mid.y + c * torch.y + turn };
    };
    for (const twist of [-1, 1]) for (let i = 0; i < count; i++) {
      // a ribbon without gaps, with brighter gulps that run along it towards the Torch
      const s = i / (count - 1), p = way(s, twist), gulp = (0.5 + 0.5 * Math.sin(s * 15 - this.time * 13 + twist)) ** 2;
      const show = k * Math.min(1, s * 6) * (0.45 + 0.55 * gulp), size = (4.4 - 2 * s) * (0.75 + 0.5 * gulp);
      drawGlyph(this.overlay, 'dot', p.x, p.y, size * 2.3, size * 2.3, 1, 0.34, 0.05, 0.2 * show, 0.5);
      drawGlyph(this.overlay, 'dot', p.x, p.y, size, size, 1, 0.55 + 0.3 * gulp, 0.14 + 0.4 * gulp, 0.85 * show, 0.6);
    }
    // the Torch swells as it drinks
    const beat = 0.75 + 0.25 * Math.sin(this.time * 14);
    drawGlyph(this.overlay, 'dot', torch.x, torch.y, 20 * beat, 20 * beat, 1, 0.5, 0.14, 0.5 * k, 0);
    this.fires.light(torch.x, torch.y, 60, 1.3 * k * beat, 0.6 * k * beat, 0.2 * k * beat);
  }

  private drawThrown(j: Journey): void {
    const { tall, wide, light, sparks } = throwsStronger(j) ? THROWN.stronger : THROWN.usual;
    for (const f of j.thrown) {
      const way = Math.abs(f.to - f.from) || 1, k = clamp(Math.abs(f.x - f.from) / way, 0, 1);
      const x = this.sx(f.x), y = this.sy(groundY(this.road, f.x) - 24 + 14 * k - Math.sin(k * Math.PI) * Math.min(26, way * 0.18));
      this.fires.flame(x, y + tall / 3, tall, wide);
      this.fires.light(x, y, light, 2.4, 1.05, 0.32);
      this.sparks(f.x, y - this.view.horizon - this.camY, sparks, 0.35);
    }
  }

  private drawEmbers(j: Journey): void {
    const near = j.things.filter((t) => t.kind === 'ember' && this.inView(t.x, 10)).sort((p, q) => Math.abs(p.x - this.camX) - Math.abs(q.x - this.camX));
    for (const t of near) {
      if (t.kind !== 'ember') continue;
      const hoard = t.fire > 1, picture = sprite(hoard ? 'hoard' : 'ember'), o = { scale: hoard ? 1.35 : 1.62 }, glow = 0.8 + 0.2 * Math.sin(this.time * 2 + t.x);
      const p = this.place(picture, t.x, o, -NEAR);
      this.shine(picture, t.x, 1.5 * glow, o, -NEAR);
      drawGlyph(this.overlay, 'dot', p.x, p.y - 2, 22, 16, 1, 0.45, 0.12, 0.45 * glow, 0);
      this.fires.flame(p.x, p.y + 1, hoard ? 13.5 : 9, hoard ? 4 : 2.5, flameSeed(t.id));
      this.fires.light(p.x, p.y - 4, 46 + t.fire * 4, 1.7 * glow, 0.7 * glow, 0.18 * glow);
    }
  }

  /** Marks what the buttons would act on, and where night will fall. */
  private drawSigns(j: Journey, forecast: Forecast): void {
    if (j.outcome !== 'travelling') return;
    const bob = Math.sin(this.time * 4) * 0.8, t = j.target;
    const sign = (glyph: string, x: number, raise: number, size: number, r: number, g: number, b: number, alpha: number): void =>
      drawGlyph(this.overlay, glyph, this.sx(x), this.sy(groundY(this.road, x) - raise - bob), size, size, r, g, b, alpha, 1);
    if (t) {
      const cart = t.kind === 'cart';
      const done = j.work.target && !j.work.spent ? j.work.time / j.work.target.time : 0, dots = 20;
      if (done <= 0) sign('marker', cart ? j.cart.x + 25 : t.x, cart ? 22 : t.kind === 'hire' ? 34 : t.kind === 'chop' ? 21 : 25, 7, 0.96, 0.82, 0.55, 0.95);
      // while the button is held a ring closes above the Torch, where no finger hides it
      else for (let i = 0; i < dots; i++) {
        const a = (i / dots) * Math.PI * 2, lit = i / dots < done, x = j.bearer.x + Math.sin(a) * 8, high = 62 + Math.cos(a) * 8;
        sign('dot', x, high, 5, 0, 0, 0, 0.35);
        sign('dot', x, high, lit ? 4.6 : 2.6, 1, lit ? 0.7 : 0.85, lit ? 0.25 : 0.65, lit ? 1 : 0.6);
      }
    }
    const aimed = j.shades.length && j.bearer.fallen <= 0 ? throwTarget(j) : null;
    if (aimed && Math.abs(aimed.x - j.bearer.x) > CFG.STRIKE.range) sign('aim', aimed.x, SHADES[aimed.kind].tall + 5, 5.5, 1, 0.5, 0.25, 0.9);
    if (forecast.duskX !== null && isTravelling(j) && this.inView(forecast.duskX)) {
      const x = forecast.duskX;
      sign('moon', x, 50, 9, 0.78, 0.82, 0.92, 0.9);
      for (let i = 2; i < 44; i += 5) this.glint(x, i, 1.6, 0.6, 0.66, 0.85, 0.45);
      this.fires.light(this.sx(x), this.sy(groundY(this.road, x) - 46), 46, 0.3, 0.36, 0.55);
    }
  }

  /**
   * Streaks between the viewer and the Road, and where they land. Each one catches the light of the flames around it.
   * Where each one is depends only on the time, so nothing has to be kept from one frame to the next.
   */
  private drawRain(thick: number, gust: number, look: Look): void {
    const { overlay, view: { w, h } } = this, share = (thick * w) / DROPS_WIDE, wide = w + h * (DROP_LEAN + BLOWN), lean = DROP_LEAN + BLOWN * gust, sky = 0.36 + 0.26 * look.day[0];
    const lit = (x: number, y: number): [number, number, number] => {
      const [r, g, b] = this.fires.reaching(x, y), glow = (v: number): number => 1 - Math.exp(-v * 0.9); // never brighter than a flame
      return [sky + (1 - sky) * glow(r), sky * 1.05 + (1 - sky) * glow(g), sky * 1.12 + (1 - sky) * glow(b)];
    };
    const roofs = this.shelters().map(({ x, floor }) => ({ x: this.sx(x), y: this.sy(floor) - (this.shelter?.roof ?? 0) }));
    const under = (x: number, y: number): { x: number; y: number } | undefined => roofs.find((roof) => Math.abs(x - roof.x) < CFG.RAIN.SHELTER && y > roof.y);
    for (let i = 0; i < Math.round((share * DROPS * wide) / w); i++) {
      const own = scatter(i, 1), near = 0.4 + 0.6 * scatter(i, 2), long = 16 * near; // a near one is longer, wider, faster and brighter
      const fallen = this.time * (1.5 + 1.5 * near) + own * 7, turn = Math.floor(fallen), y = (fallen - turn) * (h + long) - long;
      const x = ((scatter(i, turn + 3) * wide - this.camX * near) % wide + wide) % wide - y * lean;
      const roof = under(x - long * lean, y + long) ?? under(x, y);
      if (roof) { // it ends on the roof
        if (y < roof.y) drawGlyph(overlay, 'dot', x - long * lean, roof.y + 1, 4, 1.6, ...lit(x, roof.y), 0.5 * near, 0.4);
        continue;
      }
      if (this.spared > 0) {
        const { aura } = this, r = AURA * this.spared, tip = Math.hypot(x - long * lean - aura.x, y + long - aura.y);
        if (tip < r) { // it goes out against the shelter of the Torch, with a glint
          const top = Math.hypot(x - aura.x, y - aura.y), over = Math.max(0.1, top);
          if (top >= r) drawGlyph(overlay, 'dot', aura.x + ((x - aura.x) / over) * r, aura.y + ((y - aura.y) / over) * r, 5, 5, 1, 0.85, 0.55, 0.9, 0);
          continue;
        }
      }
      dropGlyph(overlay, x, y, long, lean, 1 + 0.9 * near, ...lit(x, y + long / 2), 0.85 * near);
    }
    for (let i = 0; i < Math.round(share * SPLASHES); i++) {
      const landed = this.time * (2.6 + scatter(i, 5)) + scatter(i, 6) * 7, turn = Math.floor(landed), age = landed - turn;
      const x = ((scatter(i, turn + 9) * w - this.camX) % w + w) % w, y = this.sy(groundY(this.road, x + this.camX - w / 2)) + 34 * scatter(i, turn + 21) ** 2;
      if (under(x, y)) continue;
      const [r, g, b] = lit(x, y), fade = 0.6 * (1 - age);
      drawGlyph(overlay, 'dot', x, y, 2 + 5 * age, 1 + 0.8 * age, r, g, b, fade, 0.4);
      drawGlyph(overlay, 'dot', x + 1.5 * age, y - 5 * age * (1.3 - age), 1.1, 1.6, r, g, b, fade, 0.4);
    }
  }

  private drawParticles(look: Look): void {
    for (const p of this.particles) {
      if (!this.inView(p.x, 10)) continue;
      const x = this.sx(p.x), y = this.sy(p.y), age = p.life / p.max;
      if (p.kind === 'steam') {
        const size = (6 + 17 * age) * (p.size ?? 1), [r, g, b] = this.fires.reaching(x, y), pale = 0.3 + 0.3 * look.day[0], fade = 0.5 * Math.sin(Math.PI * Math.min(1, age * 0.9 + 0.1));
        drawGlyph(this.overlay, 'puff', x, y, size, size, pale + 0.12 * Math.min(r, 3), pale + 0.12 * Math.min(g, 3), pale + 0.12 * Math.min(b, 3), fade, 0.75);
      } else if (p.kind === 'smoke') {
        const size = 5 + 9 * age;
        drawGlyph(this.overlay, 'puff', x, y, size, size, 0.012, 0.011, 0.014, 0.5 * Math.sin(Math.PI * Math.min(1, age * 1.1 + 0.08)), 1);
      } else {
        // sparks stretch along their way and cool from yellow to red
        const heat = 1 - age, size = 1.1 + 0.7 * heat;
        drawGlyph(this.overlay, 'dot', x, y, size, size * (1 + Math.min(1.2, Math.abs(p.vy) * 0.03)), 1, 0.28 + 0.55 * heat, 0.08 + 0.35 * heat * heat, 1.3 * Math.sqrt(heat), 0);
        drawGlyph(this.overlay, 'dot', x, y, 5, 5, 1, 0.4, 0.1, 0.16 * heat, 0);
      }
    }
    for (const f of this.floating) {
      const fade = 1 - clamp((f.life - 0.8) / 0.5, 0, 1), [r, g, b] = f.colour, size = 9, step = size * 0.52;
      [...f.text].forEach((ch, i) => {
        const x = this.sx(f.x) + (i - (f.text.length - 1) / 2) * step, y = this.sy(f.y);
        drawGlyph(this.overlay, 'dot', x, y, size, size, 0, 0, 0, 0.35 * fade, 1);
        drawGlyph(this.overlay, ch, x, y, size, size, r / 255, g / 255, b / 255, fade, 1);
      });
    }
  }
}

const format = (fire: number): string => String(Math.max(1, Math.round(fire)));
