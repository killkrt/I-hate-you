import { CFG } from '../../src/sim/config.ts';
import { LOW_LOAD, LOW_TORCH } from '../../src/sim/fire.ts';
import { Instruments } from '../../src/sound/instruments.ts';
import { silence, type Mood } from '../../src/sound/score.ts';
import { CYCLE, MOST_SHADES, nightAt, read, SCENES, type Scene } from './scene.ts';
import { CHOICES } from './songs.ts';

// PROTOTYPE. The Song of each Village, to be judged by ear with the five things the Music follows as controls.
// The game's own Instruments play them. Run `npm run dev` and open /prototype/village-music/.

const el = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const scene: Scene = { ...SCENES[3].scene };
let who = CHOICES[0];
let ctx: AudioContext | null = null, instruments: Instruments | null = null;
let playing = false, landOn = false, nightFrom: number | null = null;
let heard = hear();

function hear(): ReturnType<typeof read> { return read(who.village, scene); }

function timeOfDay(clock: number): string {
  const c = clock % CYCLE;
  if (c < 9) return 'Dawn';
  if (c < CFG.DAY - 26) return 'Day';
  if (c < CFG.DAY) return 'Dusk';
  if (c < CFG.DAY + 6) return 'Nightfall';
  return c < CYCLE - 9 ? 'Night' : 'Before dawn';
}

const refresh: (() => void)[] = [];
interface Slider { key: keyof Scene; title: string; max: number; step: number; says: (value: number) => string; low?: (value: number) => boolean }
const SLIDERS: readonly Slider[] = [
  { key: 'clock', title: 'Time of day', max: CYCLE - 1, step: 1, says: timeOfDay },
  { key: 'shades', title: 'Shades (Prowlers)', max: MOST_SHADES, step: 1, says: (v) => (Math.round(v) ? String(Math.round(v)) : 'None') },
  { key: 'distance', title: 'How far the Shades are', max: 1.5, step: 0.05, says: (v) => (v < 0.12 ? 'All around the Bearer' : v <= 0.5 ? `${v.toFixed(2)} screens` : `${v.toFixed(2)} screens, out of sight`) },
  { key: 'torch', title: 'Fire in the Torch', max: CFG.TORCH_MAX, step: 0.1, says: (v) => v.toFixed(1), low: (v) => v < LOW_TORCH },
  { key: 'load', title: 'Fire on the Cart (Load)', max: CFG.HEAVY_AT, step: 1, says: (v) => v.toFixed(0), low: (v) => v < LOW_LOAD },
  { key: 'defence', title: 'Defence left, at Night', max: 1, step: 0.01, says: (v) => `${Math.round(v * 100)}%`, low: (v) => v < 0.3 },
];
for (const { key, title, max, step, says, low } of SLIDERS) {
  const label = document.createElement('label'), name = document.createElement('span'), value = document.createElement('output'), input = document.createElement('input');
  Object.assign(input, { type: 'range', min: '0', max: String(max), step: String(step) });
  input.dataset.key = key;
  name.textContent = title;
  input.oninput = () => { nightFrom = null; scene[key] = Number(input.value); show(); };
  label.append(name, value, input);
  el('sliders').append(label);
  refresh.push(() => {
    const now = key === 'clock' ? scene.clock % CYCLE : scene[key];
    input.value = String(now);
    value.textContent = says(now);
    value.classList.toggle('low', low?.(now) ?? false);
  });
}

function button(into: HTMLElement, text: string, press: () => void, on?: () => boolean): HTMLButtonElement {
  const made = document.createElement('button');
  made.type = 'button';
  made.textContent = text;
  made.onclick = () => { press(); show(); };
  if (on) refresh.push(() => made.setAttribute('aria-pressed', String(on())));
  into.append(made);
  return made;
}
for (const choice of CHOICES) {
  const made = button(el('songs'), '', () => { if (who === choice && playing) return; who = choice; start(); }, () => who === choice), name = document.createElement('b'), place = document.createElement('span');
  name.textContent = choice.name;
  place.textContent = choice.place;
  made.append(name, place);
}
const isNight = (): boolean => scene.clock % CYCLE >= CFG.DAY;
button(el('times'), 'Day', () => { nightFrom = null; scene.clock = CFG.DAY / 2; }, () => !isNight());
button(el('times'), 'Night', () => { nightFrom = null; scene.clock = CFG.DAY + CFG.NIGHT / 2; }, isNight);
for (const { name, scene: chosen } of SCENES) button(el('scenes'), name, () => { nightFrom = null; Object.assign(scene, chosen); start(); });
button(el('switches'), 'Wind, fire and Shades of the game', () => { landOn = !landOn; }, () => landOn);
el('play').onclick = () => { if (playing) stop(); else start(); show(); };
el('night').onclick = () => { if (nightFrom !== null) nightFrom = null; else { start(); nightFrom = performance.now(); } show(); };
el('loud').oninput = () => show();

const PARTS: readonly (readonly [key: Exclude<keyof Mood, 'song'>, title: string])[] = [['night', 'Darkness'], ['beat', 'Beat'], ['threat', 'Blows and dread'], ['crumble', 'Drums falling apart'], ['warmth', 'Warmth of the chords'], ['muffle', 'Muffled']];
const bars = PARTS.map(([key, title]) => {
  const row = document.createElement('div'), name = document.createElement('span'), bar = document.createElement('i');
  name.textContent = title;
  row.append(name, bar);
  el('parts').append(row);
  return { key, bar };
});

function show(): void {
  heard = hear();
  for (const again of refresh) again();
  el('says').textContent = who.says;
  el('play').textContent = playing ? 'Stop' : 'Play';
  el('night').textContent = nightFrom === null ? 'Play a whole Night (2 minutes)' : 'Stop the Night here';
  for (const { key, bar } of bars) bar.style.setProperty('--full', `${Math.round(heard.music[key] * 100)}%`);
  instruments?.mix({ sounds: 0.5, music: Number(el<HTMLInputElement>('loud').value) });
}

function start(): void {
  if (!ctx) {
    ctx = new AudioContext();
    instruments = new Instruments(ctx);
  }
  void ctx.resume();
  playing = true;
}

function stop(): void {
  playing = false;
  nightFrom = null;
  instruments?.play(silence());
}

setInterval(() => {
  if (!playing || !ctx || document.hidden) return;
  if (nightFrom !== null) {
    const now = nightAt((performance.now() - nightFrom) / 1000);
    if (now) Object.assign(scene, now);
    else { nightFrom = null; scene.clock %= CYCLE; }
    show();
  }
  instruments?.play(landOn ? { ...heard, cues: [] } : { ...silence(), music: heard.music });
}, 30);

// A hidden page is slowed down by the browser, and the song would stumble: it waits instead
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { nightFrom = null; void ctx?.suspend(); } else if (playing) void ctx?.resume();
  show();
});

show();
