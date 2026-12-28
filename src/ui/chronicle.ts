import { EVERY } from '../sim/chronicle.ts';
import { CFG } from '../sim/config.ts';
import { deliveredFire } from '../sim/journey.ts';
import type { Journey, LossCause, ShadeKind } from '../sim/types.ts';

// The story of a Journey, told in pictures when it ends.

export type Fate = 'delivered' | 'spent' | 'taken' | 'torch';
const CAUSES: Array<[LossCause, Fate, string]> = [
  ['hired', 'spent', 'Hiring'], ['built', 'spent', 'Barricades'], ['stoked', 'spent', 'Stoking'], ['moves', 'spent', 'Your Moves'],
  ['stolen', 'taken', 'Stolen by Shades'], ['struck', 'taken', 'Blows taken'], ['falls', 'taken', 'Falls'],
  ['dark', 'taken', 'Walking in the dark'], ['rain', 'taken', 'The Rain'],
];
const FATE: Record<Fate, string> = { delivered: 'Delivered', spent: 'Spent by you', taken: 'Taken by the dark', torch: 'Left in your Torch' };
const SHADES: Record<ShadeKind, [one: string, many: string]> = {
  prowler: ['Prowler', 'Prowlers'], thief: ['Thief', 'Thieves'], brute: ['Brute', 'Brutes'], lurker: ['Lurker', 'Lurkers'], hurler: ['Hurler', 'Hurlers'],
};

export interface Part { fate: Fate; name: string; fire: number }

/** Where all the Fire went, in whole Fires that add up to `total`; the largest first within each fate. */
export function fateOfFire(j: Journey): { total: number; parts: Part[] } {
  const total = Math.round(j.gathered), delivered = j.outcome === 'arrived' ? deliveredFire(j) : 0;
  const exact = [
    ...CAUSES.map(([cause, fate, name]) => ({ fate, name, fire: j.losses[cause] })),
    { fate: 'torch' as const, name: FATE.torch, fire: j.bearer.torch },
  ].filter((p) => p.fire > 1e-6);
  const parts: Part[] = exact.map((p) => ({ ...p, fire: Math.floor(p.fire) }));
  // What rounding down leaves over goes to those that lost the most by it.
  const byRest = exact.map((p, i) => ({ i, rest: p.fire % 1 })).sort((a, b) => b.rest - a.rest);
  const over = total - delivered - parts.reduce((sum, p) => sum + p.fire, 0);
  for (let n = 0; n < over && byRest.length; n++) parts[byRest[n % byRest.length].i].fire++;
  return { total, parts: [{ fate: 'delivered' as const, name: FATE.delivered, fire: delivered }, ...parts.sort((a, b) => b.fire - a.fire)].filter((p) => p.fire > 0) };
}

export interface Span { from: number; to: number }

/** The Nights and the Rains that came before the Journey ended, in seconds from its start. */
export function spansOf(j: Journey): { nights: Span[]; rains: Span[] } {
  const until = (from: number, lasts: number): Span => ({ from, to: Math.min(from + lasts, j.time) });
  const nights: Span[] = [];
  for (let from = CFG.DAY; from < j.time; from += CFG.DAY + CFG.NIGHT) nights.push(until(from, CFG.NIGHT));
  return { nights, rains: j.rains.filter((from) => from < j.time).map((from) => until(from, CFG.RAIN.LASTS)) };
}

/** The Load at every moment that was noted, down to the last one. */
export const loadOverTime = (j: Journey): Array<[time: number, load: number]> =>
  [...j.chronicle.load.map((load, i): [number, number] => [i * EVERY, load]).filter(([time]) => time < j.time), [j.time, j.load]];

const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const count = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

/** The whole infographic. */
export function drawChronicle(j: Journey): HTMLElement {
  const root = document.createElement('section');
  root.className = 'chronicle';
  root.innerHTML = `<div class="told">${course()}${figures(j)}</div>${fates(j)}`;
  drawCourse(root.querySelector('.course')!, j);
  return root;
}

function figures(j: Journey): string {
  const kinds = (Object.keys(SHADES) as ShadeKind[]).map((kind) => ({ kind, n: j.chronicle.shades[kind] })).filter(({ n }) => n).sort((a, b) => b.n - a.n);
  const tiles: Array<[value: string, label: string, more: string]> = [
    [clock(j.time), 'on the Road', count(j.phase === 'night' ? j.day : j.day - 1, 'Night')],
    [String(j.tally.shades), j.tally.shades === 1 ? 'Shade slain' : 'Shades slain', kinds.map(({ kind, n }) => `<span>${count(n, ...SHADES[kind])}</span>`).join(' ')],
    [String(j.followers.length), `${j.followers.length === 1 ? 'Follower' : 'Followers'} alive`, j.tally.followersLost ? `${j.tally.followersLost} lost` : 'None lost'],
    [String(j.tally.falls), j.tally.falls === 1 ? 'Fall' : 'Falls', j.tally.falls ? '' : 'The Torch held'],
  ];
  return `<ul class="figures">${tiles.map(([value, label, more]) => `<li><b>${value}</b><span>${label}</span><small>${more}</small></li>`).join('')}</ul>`;
}

/** The bar with all the Fire, and under it what each part is made of. */
function fates(j: Journey): string {
  const { total, parts } = fateOfFire(j), order: Fate[] = ['delivered', 'spent', 'taken', 'torch'];
  const sums = order.map((fate) => ({ fate, fire: parts.filter((p) => p.fate === fate).reduce((sum, p) => sum + p.fire, 0) }));
  const most = Math.max(1, ...parts.filter((p) => p.fate === 'spent' || p.fate === 'taken').map((p) => p.fire)); // one scale for both columns
  const head = (fate: Fate): string => `<h3 class="${fate}">${FATE[fate]} <b>${sums.find((s) => s.fate === fate)!.fire}</b></h3>`;
  const column = (fate: Fate): string => `<div>${head(fate)}<ul>${parts.filter((p) => p.fate === fate)
    .map((p) => `<li><span>${p.name}</span><b>${p.fire}</b><i class="${fate}" style="width:${(100 * p.fire) / most}%"></i></li>`).join('')}</ul></div>`;
  const shown = sums.filter((s) => s.fire > 0);
  return `<div class="fates"><h2>Where ${total} Fire went</h2>
    <div class="whole" role="img" aria-label="${shown.map((s) => `${FATE[s.fate]}: ${s.fire}`).join(', ')}">${shown.map((s) => `<i class="${s.fate}" style="flex-grow:${s.fire}"></i>`).join('')}</div>
    <div class="ends">${head('delivered')}${sums[3].fire ? head('torch') : ''}</div>
    <div class="columns">${column('spent')}${column('taken')}</div></div>`;
}

// ---------------------------------------------------------------- the Fire on the Cart, from the start to the end

const course = (): string => `<div class="course"><header><h2>The Fire on the Cart</h2><p class="key"></p></header>
  <div class="plot"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"></svg></div>
  <div class="lane"></div></div>`;

function drawCourse(el: HTMLElement, j: Journey): void {
  const plot = el.querySelector<HTMLElement>('.plot')!, lane = el.querySelector<HTMLElement>('.lane')!;
  const points = loadOverTime(j), { nights, rains } = spansOf(j), { falls, followersLost } = j.chronicle;
  const peak = points.reduce((a, b) => (b[1] > a[1] ? b : a)), step = [5, 10, 20, 50, 100].find((s) => peak[1] / s < 4) ?? 200;
  const top = peak[1] * 1.22; // room for the number at the highest point
  const left = (time: number): number => (100 * time) / j.time, up = (load: number): number => (100 * load) / top;
  const place = (to: HTMLElement, className: string, style: string, text = ''): void => {
    const mark = document.createElement('span');
    mark.className = className;
    mark.style.cssText = style;
    mark.textContent = text;
    to.append(mark);
  };
  const spanStyle = (s: Span): string => `left:${left(s.from)}%;width:${left(s.to - s.from)}%`;

  nights.forEach((s, i) => place(plot, 'night', spanStyle(s), left(s.to - s.from) > 11 ? `Night ${i + 1}` : ''));
  for (let load = step; load < peak[1]; load += step) place(plot, 'grid', `bottom:${up(load)}%`, String(load));
  const line = points.map(([time, load]) => `${left(time).toFixed(2)} ${(100 - up(load)).toFixed(2)}`).join('L');
  const svg = plot.querySelector('svg')!;
  svg.innerHTML = `<path class="wash" d="M${line}L100 100L0 100Z"/><path class="line" d="M${line}"/>`;
  plot.append(svg); // over the Nights and the grid
  const loadAt = (time: number): number => points[Math.min(points.length - 1, Math.round(time / EVERY))][1];
  place(plot, 'most', `left:${left(peak[0])}%;bottom:${up(peak[1])}%`, String(Math.round(peak[1])));
  for (const time of falls) place(plot, 'fall', `left:${left(time)}%;bottom:${up(loadAt(time))}%`);
  for (const s of rains) place(lane, 'rain', spanStyle(s));
  for (const time of followersLost) place(lane, 'lost', `left:${left(time)}%`);

  const keys: Array<[string, boolean, string]> = [
    ['fall', falls.length > 0, 'Fall'], ['lost', followersLost.length > 0, 'Follower lost'], ['rain', rains.length > 0, 'Rain'],
  ];
  el.querySelector('.key')!.innerHTML = keys.filter(([, there]) => there).map(([name, , text]) => `<span><i class="${name}"></i>${text}</span>`).join('');
  lane.hidden = !rains.length && !followersLost.length;
  plot.setAttribute('role', 'img');
  plot.setAttribute('aria-label', `It started with ${Math.round(points[0][1])} Fire, had ${Math.round(peak[1])} at the most and ended with ${Math.floor(j.load + 1e-6)}`);
  readOut(plot, (share) => {
    const time = share * j.time, night = nights.findIndex((s) => time >= s.from && time < s.to);
    const [at, load] = points[Math.min(points.length - 1, Math.round(time / EVERY))];
    const day = 1 + nights.filter((s) => time >= s.from + CFG.NIGHT).length;
    return { x: left(at), y: up(load), text: `${Math.round(load)} Fire`, when: `${night < 0 ? `Day ${day}` : `Night ${night + 1}`}, ${clock(at)}` };
  });
}

/** A line that follows the mouse or the finger and says how much Fire there was. */
function readOut(plot: HTMLElement, at: (share: number) => { x: number; y: number; text: string; when: string }): void {
  const cursor = document.createElement('div');
  cursor.className = 'cursor';
  cursor.innerHTML = '<i></i><div><b></b><small></small></div>';
  cursor.hidden = true;
  plot.append(cursor);
  const [dot, box, value, when] = ['i', 'div', 'b', 'small'].map((tag) => cursor.querySelector<HTMLElement>(tag)!);
  const show = (e: PointerEvent): void => {
    const { left, width } = plot.getBoundingClientRect(), here = at(Math.min(1, Math.max(0, (e.clientX - left) / width)));
    cursor.hidden = false;
    cursor.style.left = `${here.x}%`;
    dot.style.bottom = `${here.y}%`;
    box.style.transform = `translateX(${-here.x}%)`; // never beyond the edges
    value.textContent = here.text;
    when.textContent = here.when;
  };
  plot.onpointerdown = plot.onpointermove = show;
  plot.onpointerleave = () => { cursor.hidden = true; };
}
