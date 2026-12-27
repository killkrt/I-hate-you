import { clamp, randomFrom } from '../sim/math.ts';

// What the Music is made of, computed sample by sample once, before it starts: the blows of its
// drums, a cloud of sound, an old static and the room they are all in. Far richer than what could be
// built live for every blow, and lighter to play. No browser code: it runs in matter-worker.ts,
// so that the game never waits for it.
// Every number below is tuning, judged by ear.

/** Sounds like matter, not like circuits: gravel, wood, friction, air. */
export const BLOWS = ['kick', 'snare', 'shaker', 'hat', 'crunch', 'knock', 'scrape', 'boom', 'breath'] as const;
export type Blow = (typeof BLOWS)[number];

export type Samples = Float32Array<ArrayBuffer>;
export interface Matter {
  blows: Record<Blow, Samples[]>; // a few takes of each, in one channel
  broken: Record<Blow, Samples[]>; // the same takes, from a machine that is failing
  cloud: Samples[]; // the rest is in two channels
  dust: Samples[];
  hall: Samples[];
}

export const CLOUD = { note: 50, lasts: 8 }; // the note its chord is built on, and its seconds
export const BREATH = 1; // seconds the breath lasts: it is loudest at its very end

const TAU = Math.PI * 2, TAKES = 5;

/** `rate` is in samples per second. Always the same samples for the same rate. */
export function makeMatter(rate: number): Matter {
  const blows = {} as Matter['blows'], broken = {} as Matter['broken'];
  BLOWS.forEach((name, b) => {
    blows[name] = Array.from({ length: TAKES }, (_, take) => finish(blow(name, rate, randomFrom(4000 + b * 100 + take), take), rate));
    broken[name] = blows[name].map((whole, take) => ruin(whole, rate, take));
  });
  return { blows, broken, cloud: cloud(rate), dust: dust(rate), hall: hall(rate) };
}

function blow(name: Blow, rate: number, chance: () => number, take: number): Samples {
  const noise = (): number => chance() * 2 - 1, vary = 0.92 + 0.16 * chance();
  /** Tiny stones: a few impulses at random moments, each a burst of noise that dies at once. */
  const gravel = (perSecond: number, dies: number): (() => number) => {
    let loud = 0;
    return () => {
      if (chance() < perSecond / rate) loud = 0.35 + 0.65 * chance();
      loud *= Math.exp(-1 / (dies * rate));
      return noise() * loud;
    };
  };
  switch (name) {
    case 'kick': { // felt more than heard: a deep fall, a soft thump of the skin, no click
      const skin = around(rate, 420, 0.8);
      let phase = 0;
      return draw(rate, 0.55, (t) => {
        phase += TAU * (43 + 78 * Math.exp(-t / 0.031) + 210 * Math.exp(-t / 0.005)) / rate;
        const body = Math.tanh(Math.sin(phase) * 1.9 + 0.12 * Math.sin(phase * 2)) * Math.exp(-Math.max(0, t - 0.05) / 0.085);
        return body + skin(noise()) * 1.3 * Math.exp(-t / 0.011);
      });
    }
    case 'snare': { // hands and gravel in a small room, over a dull skin
      const wide = around(rate, 1500 * vary, 0.5), top = above(rate, 480), stones = gravel(900, 0.0022);
      let phase = 0;
      return draw(rate, 0.42, (t) => {
        phase += TAU * 168 * vary * (1 + 0.8 * Math.exp(-t / 0.012)) / rate;
        let hands = 0;
        for (const start of [0, 0.0085, 0.019]) if (t >= start) hands += Math.exp(-(t - start) / 0.0045);
        const tail = Math.exp(-t / 0.075);
        return Math.tanh(1.5 * (Math.sin(phase) * 0.7 * Math.exp(-t / 0.04) + wide(noise()) * (0.9 * hands + 0.8 * tail) + top(stones()) * 0.9 * tail));
      });
    }
    case 'shaker': { // it swells before it falls: a movement, not a tick
      const air = around(rate, 5600 * vary, 0.7), peak = 0.014 + 0.004 * take;
      return draw(rate, 0.13, (t) => air(noise()) * (t < peak ? (t / peak) ** 2 : Math.exp(-(t - peak) / 0.02)));
    }
    case 'hat': {
      const thin = above(rate, 7800), stones = gravel(2500, 0.0008);
      return draw(rate, 0.1, (t) => thin(noise() * 0.6 + stones()) * Math.exp(-t / (0.011 + 0.004 * take)));
    }
    case 'crunch': { // one step on gravel
      const near = around(rate, 1300 * 2 ** (chance() * 1.1), 0.9), stones = gravel(330, 0.0016);
      return draw(rate, 0.12, (t) => near(stones() + (t < 0.0015 ? noise() : 0)) * Math.exp(-t / 0.03));
    }
    case 'knock': { // something hollow, of wood
      const dull = around(rate, 1500, 0.6);
      const modes = [[168, 0.05, 1], [391, 0.034, 0.6], [702, 0.018, 0.4], [1130, 0.009, 0.3]].map(([hertz, dies, loud]) => ({ turn: TAU * hertz * vary * (1 + 0.03 * chance()), dies, loud }));
      return draw(rate, 0.3, (t) => {
        let sum = dull(noise()) * 1.1 * Math.exp(-t / 0.003);
        for (const { turn, dies, loud } of modes) sum += Math.sin(turn * t) * loud * Math.exp(-t / dies);
        return Math.tanh(sum * 1.4);
      });
    }
    case 'scrape': { // dragged, catching and letting go
      const body = around(rate, 900 + 350 * take, 1.4), lasts = 0.34;
      let grip = 0, aim = 0;
      return draw(rate, lasts, (t, i) => {
        if (i % Math.round(rate / 47) === 0) aim = chance() ** 2;
        grip += (aim - grip) * 0.004;
        return body(noise()) * grip * Math.sin(Math.PI * t / lasts) * 3;
      });
    }
    case 'boom': { // far away, large
      const rumble = around(rate, 130, 0.6);
      let phase = 0;
      return draw(rate, 2.2, (t) => {
        phase += TAU * (36 + 26 * Math.exp(-t / 0.09)) / rate;
        return Math.tanh(Math.sin(phase) * 1.4) * Math.exp(-t / 0.42) + rumble(noise()) * 0.9 * Math.exp(-t / 0.3);
      });
    }
    case 'breath': { // air drawn in, up to the beat
      const low = around(rate, 480, 0.7), high = around(rate, 2300, 0.7);
      return draw(rate, BREATH, (t) => {
        const n = noise(), rise = t / BREATH;
        return (low(n) * (1 - rise) + high(n) * rise) * rise ** 3 * Math.min(1, (BREATH - t) / 0.006);
      });
    }
  }
}

/** A little worn, as loud as every other blow, and faded at its end. */
function finish(samples: Samples, rate: number): Samples {
  const keep = 1 - Math.exp(-TAU * 15875 / rate), fade = Math.min(samples.length, Math.round(rate * 0.004));
  let dull = 0, peak = 0;
  for (let i = 0; i < samples.length; i++) {
    dull += (samples[i] - dull) * keep;
    samples[i] = Math.tanh(dull * 1.25);
    peak = Math.max(peak, Math.abs(samples[i]));
  }
  for (let i = 0; i < samples.length; i++) samples[i] *= 0.95 / peak * Math.min(1, (samples.length - 1 - i) / fade);
  return samples;
}

/** The same blow from a machine that is failing: fewer samples, fewer levels, sagging, with gaps. */
function ruin(whole: Samples, rate: number, take: number): Samples {
  const chance = randomFrom(900 + take), hold = Math.round(rate / [9000, 3800, 12000, 6000][take % 4]), gap = Math.round(rate * 0.017), samples = new Float32Array(whole.length);
  let held = 0, open = true;
  for (let i = 0; i < samples.length; i++) {
    if (i % gap === 0) open = i === 0 || chance() < 0.72; // its start is always there, or it would not be a blow
    if (i % hold === 0) held = Math.round(whole[Math.floor(i * (1 - 0.16 * i / samples.length))] * 7) / 7;
    samples[i] = open ? held * 0.85 : 0;
  }
  return samples;
}

/** Hundreds of short pieces of the same open chord, each with a place, a length and a tuning of its own. It can be looped. */
function cloud(rate: number): Samples[] {
  const length = Math.round(CLOUD.lasts * rate), sides = [new Float32Array(length), new Float32Array(length)], chance = randomFrom(77), root = 440 * 2 ** ((CLOUD.note - 69) / 12);
  for (let grain = 0; grain < 230; grain++) {
    const up = [0, 0, 7, 7, 12, 12, 14, 19][Math.floor(chance() * 8)], turn = TAU * root * 2 ** ((up + (chance() - 0.5) * 0.24) / 12) / rate, long = Math.round((0.12 + 0.5 * chance() ** 2) * rate);
    const from = Math.floor(chance() * length), side = chance(), loud = 0.16 * (0.3 + 0.7 * chance()) * (up > 12 ? 0.45 : 1), drive = 1 + 2.5 * chance(), torn = chance() < 0.3; // some start at once, like something torn
    for (let i = 0; i < long; i++) {
      const t = i / long, shape = torn ? Math.min(1, i / 90) * (1 - t) ** 2 : Math.sin(Math.PI * t) ** 2;
      const sample = Math.tanh(Math.sin(turn * i) * drive + 0.3 * Math.sin(turn * 2.003 * i)) * shape * loud, at = (from + i) % length;
      sides[0][at] += sample * Math.sqrt(1 - side);
      sides[1][at] += sample * Math.sqrt(side);
    }
  }
  return sides;
}

/** Static, and the crackle of something old. It can be looped. */
function dust(rate: number): Samples[] {
  const chance = randomFrom(5);
  return [0, 1].map(() => {
    let slow = 0, pop = 0;
    return draw(rate, 6, () => {
      slow += ((chance() * 2 - 1) - slow) * 0.35;
      if (chance() < 2 / rate) pop = (chance() * 2 - 1) * 0.4 + 0.6 * chance() ** 6;
      pop *= -0.55;
      return slow * 0.05 + pop;
    });
  });
}

/** How a large dark place answers: a moment of nothing, a few walls, then a tail that is wide, loses its highs first and has no lows to muddy the rest. */
function hall(rate: number): Samples[] {
  const lasts = 5.5, late = Math.round(0.016 * rate);
  return [11, 12].map((seed) => {
    const chance = randomFrom(seed), thin = above(rate, 190);
    let dull = 0;
    const samples = draw(rate, lasts, (t, i) => {
      dull += ((chance() * 2 - 1) - dull) * (0.06 + 0.5 * Math.exp(-t / (lasts * 0.16)));
      return i < late ? 0 : thin(dull) * Math.exp(-6.2 * t / lasts) * Math.min(1, (i - late) / (0.03 * rate) + 0.15);
    });
    for (let wall = 0; wall < 9; wall++) samples[late + Math.floor(chance() * 0.07 * rate)] += (chance() < 0.5 ? -1 : 1) * 0.7 * 0.85 ** wall;
    return samples;
  });
}

function draw(rate: number, seconds: number, at: (t: number, i: number) => number): Samples {
  const samples = new Float32Array(Math.ceil(seconds * rate));
  for (let i = 0; i < samples.length; i++) samples[i] = at(i / rate, i);
  return samples;
}

/** Lets through what is around this frequency. */
function around(rate: number, frequency: number, q: number): (sample: number) => number {
  const g = Math.tan(Math.PI * clamp(frequency / rate, 0, 0.45)), k = 1 / q, a = 1 / (1 + g * (g + k));
  let one = 0, two = 0;
  return (sample) => {
    const rest = sample - two, band = a * one + g * a * rest, low = two + g * band;
    one = 2 * band - one;
    two = 2 * low - two;
    return band * k;
  };
}

/** Lets through what is above it. */
function above(rate: number, frequency: number): (sample: number) => number {
  const g = Math.tan(Math.PI * clamp(frequency / rate, 0, 0.45)), k = 1.2, a = 1 / (1 + g * (g + k));
  let one = 0, two = 0;
  return (sample) => {
    const rest = sample - two, band = a * one + g * a * rest, low = two + g * band;
    one = 2 * band - one;
    two = 2 * low - two;
    return sample - k * band - low;
  };
}
