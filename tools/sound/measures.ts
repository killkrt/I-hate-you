// What can be said of a sound without ears: that it works, never that it sounds good.
// No browser code here: the samples come from tools/sound/render.ts.

/** One sound as it was computed: samples for the left and for the right, from -1 to 1 when nothing distorts. */
export interface Recording { rate: number; left: Float32Array; right: Float32Array }

/** The same sound made at the centre of the screen; at the left edge and at the right edge, when it has a place; with a small Load and with a large one, when it follows the Load; in the other Villages, at Night and among many Shades, when it changes there. */
export interface Takes { centre: Recording; left?: Recording; right?: Recording; small?: Recording; large?: Recording; elsewhere?: Recording[] }

/** A sound to judge. `lasts` is the time a short one is expected to end within, in seconds; a continuous one has none. */
export interface Judged { name: string; lasts?: number }

/** Whether a sound works, and the one line that says why. */
export interface Verdict { ok: boolean; line: string }

const HEARD = 0.01; // a sound whose loudest moment is below this is silent
const GONE = 0.001; // below this, what is left of a sound is not noticed
const AFTER = 0.5; // seconds computed after a short sound should have ended, to see that it has
const COMES_UP = 2; // seconds a continuous sound is given to come up, before it is measured
const HELD = 12; // seconds a continuous sound is then measured for: longer than its slowest sway
const STEADY = 0.25; // the quietest second of a continuous sound is at least this much of its loudest one
const STANDS_OUT = 0; // dB over everything else together at which a sound is clearly heard in a crowd
const LOW = 500; // Hz below which a sound counts less and less in a crowd
const HIGH = 1000; // Hz above which almost nothing is left of the Music when it is muffled
const MUFFLED = 0.05; // how much of its level can still be there
const NAME = 20; // letters kept for a sound's name, so that the lines stay in columns
const CLEARLY = 1.25; // a sound is on one side when it is this many times louder there than on the other, and louder or deeper than another when it is so by this much

/** How many seconds of a sound have to be computed to judge it. */
export const secondsToMake = (sound: Judged): number => (sound.lasts === undefined ? COMES_UP + HELD : sound.lasts + AFTER);

/** Not silent, not distorted, on its side when it has one; a short sound ends in time, a continuous one holds its level. */
export function judge(sound: Judged, takes: Takes): Verdict {
  const found: string[] = [], wrong: string[] = [];
  const all = [takes.centre, takes.left, takes.right, takes.small, takes.large, ...(takes.elsewhere ?? [])].filter((take) => take !== undefined), everywhere = [takes.centre, ...(takes.elsewhere ?? [])], peak = Math.max(...all.map(loudest));
  if (Number.isNaN(peak)) wrong.push('broken: not a number at some moment');
  else if (peak > 1) wrong.push(`distorted: peak ${peak.toFixed(2)}`);
  else found.push(`peak ${peak.toFixed(2)}`);
  if (loudest(takes.centre) < HEARD) wrong.push('silent');
  else if (everywhere.some((take) => loudest(take) < HEARD)) wrong.push('silent in some Village, by Day or at Night, or among many Shades');
  if (sound.lasts !== undefined) {
    const end = Math.max(...all.map(endsAt));
    if (end > sound.lasts) wrong.push(`ends at ${end.toFixed(2)} s, not within ${sound.lasts.toFixed(2)}`);
    else found.push(`ends at ${end.toFixed(2)} s`);
  } else {
    const held = everywhere.map(levelsHeld), ranges = held.map(([quietest, loudest]) => `${quietest.toFixed(3)} to ${loudest.toFixed(3)}`).join(', ');
    if (held.some(([quietest, loudest]) => quietest < loudest * STEADY)) wrong.push(`does not hold its level: ${ranges}`);
    else found.push(`holds its level: ${ranges}`);
  }
  const sides = (['left', 'right'] as const).filter((side) => takes[side]); // what only ever happens on one side is made there alone
  if (sides.length) {
    const misplaced = sides.map((side) => misplacedOn(side, takes[side]!)).filter((flaw) => flaw !== undefined);
    if (misplaced.length) wrong.push(...misplaced);
    else found.push(sides.map((side) => `${side} on the ${side}`).join(', '));
  }
  if (takes.small && takes.large) {
    const [quiet, loud] = [takes.small, takes.large].map((take) => Math.hypot(level(take.left), level(take.right))), [high, low] = [takes.small, takes.large].map(pitchOf);
    const loads = `with a small Load and a large one: level ${quiet.toFixed(3)} and ${loud.toFixed(3)}, around ${high.toFixed(0)} and ${low.toFixed(0)} Hz`;
    if (!(loud > quiet * CLEARLY)) wrong.push(`not louder with a large Load (${loads})`);
    if (!(high > low * CLEARLY)) wrong.push(`not deeper with a large Load (${loads})`);
    if (loudest(takes.small) < HEARD) wrong.push('silent with a small Load');
    if (loud > quiet * CLEARLY && high > low * CLEARLY) found.push(`louder and deeper with a large Load: ${quiet.toFixed(3)} to ${loud.toFixed(3)}, ${high.toFixed(0)} to ${low.toFixed(0)} Hz`);
  }
  return verdict(sound, wrong, found);
}

/** A crowded moment as it was computed: what must be heard, by itself; everything else, by itself; all of it together; and when what must be heard starts and for how long it is listened to, in seconds; and up to which peak the Instruments leave the sounds together as they are. */
export interface Crowd { alone: Recording; others: Recording; together: Recording; moments: readonly { at: number; lasts: number }[]; unbent: number }

/** Whether something is clearly heard every time it happens in a crowd, and whether the crowd as a whole stays below the point where the Instruments begin to hold it back. */
export function judgeCrowd(name: string, { alone, others, together, moments, unbent }: Crowd): Verdict {
  const found: string[] = [], wrong: string[] = [], peak = loudest(together);
  const over = moments.map(({ at, lasts }) => {
    const [mine, theirs] = [alone, others].map((r) => Math.hypot(...[r.left, r.right].map((samples) => level(asHeard(samples, r.rate), Math.round(at * r.rate), Math.round(lasts * r.rate)))));
    return 20 * Math.log10(mine / theirs);
  });
  const least = Math.min(...over);
  if (!moments.length) wrong.push('it never happens');
  else if (!(least >= STANDS_OUT)) wrong.push(`lost in the crowd: ${least.toFixed(1)} dB over the rest at worst`);
  else found.push(`heard ${moments.length} times, ${least.toFixed(1)} to ${Math.max(...over).toFixed(1)} dB over the rest`);
  if (!(peak <= unbent)) wrong.push(`distorted: peak ${peak.toFixed(2)}`);
  else found.push(`peak ${peak.toFixed(2)} all together`);
  return verdict({ name }, wrong, found);
}

/** Whether the Music works at one moment: not silent, not distorted, louder than at a calmer moment, if there is one to compare it with, and with almost nothing high left, if it has to be muffled. */
export function judgeMusic(name: string, made: Recording, { calmer, muffled = false }: { calmer?: Recording; muffled?: boolean } = {}): Verdict {
  const found: string[] = [], wrong: string[] = [], peak = loudest(made), from = Math.round(COMES_UP * made.rate);
  const levelOf = (r: Recording): number => Math.hypot(level(r.left, from), level(r.right, from));
  if (Number.isNaN(peak)) wrong.push('broken: not a number at some moment');
  else if (peak > 1) wrong.push(`distorted: peak ${peak.toFixed(2)}`);
  else if (peak < HEARD) wrong.push('silent');
  else found.push(`peak ${peak.toFixed(2)}`);
  found.push(`level ${levelOf(made).toFixed(3)}`);
  if (calmer && !(levelOf(made) > levelOf(calmer) * CLEARLY)) wrong.push(`not louder than when it is calm: ${levelOf(calmer).toFixed(3)}`);
  if (muffled) {
    const high = levelOf({ ...made, left: aboveHigh(made.left, made.rate), right: aboveHigh(made.right, made.rate) }) / levelOf(made), says = `${(100 * high).toFixed(1)}% of it above ${HIGH} Hz`;
    if (high <= MUFFLED) found.push(says);
    else wrong.push(`not muffled: ${says}`);
  }
  return verdict({ name }, wrong, found);
}

/** Only what is above HIGH: four times the simplest filter, or too much of what is just below would be left. */
function aboveHigh(samples: Float32Array, rate: number): Float32Array {
  return [1, 2, 3, 4].reduce((left) => highPass(left, rate, HIGH), samples);
}

/** Leaves out most of what is low, which the ear, and a phone even more, hears much less than its samples say. */
const asHeard = (samples: Float32Array, rate: number): Float32Array => highPass(samples, rate, LOW);

function highPass(samples: Float32Array, rate: number, frequency: number): Float32Array {
  const keeps = 1 / (1 + 2 * Math.PI * frequency / rate), out = new Float32Array(samples.length);
  for (let i = 1; i < samples.length; i++) out[i] = keeps * (out[i - 1] + samples[i] - samples[i - 1]);
  return out;
}

/** Around which pitch a sound is, in Hz: the faster its samples change for how loud it is, the higher. */
function pitchOf(r: Recording): number {
  let change = 0, sum = 0;
  for (const samples of [r.left, r.right]) {
    for (let i = 1; i < samples.length; i++) {
      change += (samples[i] - samples[i - 1]) ** 2;
      sum += samples[i] ** 2;
    }
  }
  return sum === 0 ? 0 : Math.sqrt(change / sum) * r.rate / (2 * Math.PI);
}

/** The verdict on a sound that could not even be made. */
export const notMade = (sound: Judged, error: unknown): Verdict => verdict(sound, [`could not be made: ${error instanceof Error ? error.message : String(error)}`]);

/** One line: what is wrong first, then, in brackets, what was found to be right. */
function verdict(sound: Judged, wrong: string[], found: string[] = []): Verdict {
  return { ok: wrong.length === 0, line: `${wrong.length ? 'FAIL' : 'ok  '}  ${sound.name.padEnd(NAME)} ${wrong.length ? `${wrong.join('; ')}${found.length ? ` (${found.join(', ')})` : ''}` : found.join(', ')}` };
}

/** When a recording goes quiet for good, in seconds from its start. */
function endsAt(r: Recording): number {
  let last = r.left.length;
  while (last > 0 && Math.abs(r.left[last - 1]) < GONE && Math.abs(r.right[last - 1]) < GONE) last--;
  return last / r.rate;
}

/** The level of the quietest and of the loudest second of a continuous sound, once it has come up. */
function levelsHeld(r: Recording): [quietest: number, loudest: number] {
  const levels: number[] = [];
  for (let from = Math.round(COMES_UP * r.rate); from + r.rate <= r.left.length; from += r.rate) levels.push(Math.max(level(r.left, from, r.rate), level(r.right, from, r.rate)));
  return [Math.min(...levels), Math.max(...levels)];
}

/** What is wrong with where a sound made at one edge of the screen is heard, if anything. */
function misplacedOn(side: 'left' | 'right', r: Recording): string | undefined {
  const other = side === 'left' ? 'right' : 'left', there = level(r[side]), across = level(r[other]);
  if (across > there * CLEARLY) return `${side} is louder on the ${other}`;
  if (there > across * CLEARLY) return undefined;
  return `${side} is not louder on the ${side}`;
}

/** How loud a stretch of samples is as a whole (root mean square). */
function level(samples: Float32Array, from = 0, count = samples.length - from): number {
  let sum = 0;
  for (let i = from; i < from + count; i++) sum += samples[i] ** 2;
  return Math.sqrt(sum / count);
}

/** The loudest moment of a recording, on either side. Not a number if any moment is not. */
function loudest(r: Recording): number {
  let most = 0;
  for (const samples of [r.left, r.right]) {
    for (const sample of samples) {
      if (Number.isNaN(sample)) return NaN;
      most = Math.max(most, Math.abs(sample));
    }
  }
  return most;
}
