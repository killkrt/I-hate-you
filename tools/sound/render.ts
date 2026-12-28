import type { VillageId } from '../../src/sim/campaign.ts';
import { DT } from '../../src/sim/config.ts';
import { randomFrom } from '../../src/sim/math.ts';
import { Instruments, UNBENT } from '../../src/sound/instruments.ts';
import { lastsFor, silence, SILENT, type ContinuousSound, type Heard, type ShortSound } from '../../src/sound/score.ts';
import { judge, judgeCrowd, judgeMusic, notMade, secondsToMake, type Recording, type Verdict } from './measures.ts';
import { mostCrowded, MUST_BE_HEARD } from './night.ts';
import { musicMoments, toMeasure, type Measured } from './stage.ts';

// Runs in the windowless Chrome of the measuring command (tools/sound/measure.ts):
// every sound is made by the game's own Instruments on a context that only
// computes, so nothing is played, and then measured.

const RATE = 44100; // samples per second

/** The sounds of the game in three groups, in the order of the Score's lists: those that end, those that go on, and the Shades, one kind and side after the other. */
export type Group = 'short' | 'continuous' | 'shades';
const groupOf = ({ name, lasts }: Measured): Group => (lasts !== undefined ? 'short' : /Left$|Right$/.test(name) ? 'shades' : 'continuous');

/** One verdict per sound of a group. */
export async function measureSounds(group: Group): Promise<Verdict[]> {
  const verdicts: Verdict[] = [];
  for (const sound of toMeasure().filter((sound) => groupOf(sound) === group)) {
    const seconds = secondsToMake(sound);
    try {
      const [centre, left, right, small, large] = await Promise.all([sound.centre, sound.left, sound.right, sound.small, sound.large].map((heard) => heard && make(heard, seconds)));
      const elsewhere = await Promise.all(sound.elsewhere.map((heard) => make(heard, seconds)));
      verdicts.push(judge(sound, { centre: centre!, left, right, small, large, elsewhere }));
    } catch (error) { verdicts.push(notMade(sound, error)); }
  }
  return verdicts;
}

/** The Song of a Village alone, at each of its moments. */
export async function measureMusic(village: VillageId): Promise<Verdict[]> {
  const moments = musicMoments(village), made = new Map(await Promise.all(moments.map(async ({ name, heard }) => [name, await make(Array<Heard>(Math.round(MUSIC_LASTS / DT)).fill(heard), MUSIC_LASTS)] as const)));
  return moments.map(({ name, louderThan, muffled }) => judgeMusic(name, made.get(name)!, { calmer: louderThan === undefined ? undefined : made.get(louderThan), muffled }));
}
const MUSIC_LASTS = 12; // seconds of it: more than a phrase, so that it is heard changing chord

/** What must be heard in the most crowded Night on the Road to a Village, under every sky it can have: one verdict for each sound there. */
export async function measureCrowdedNights(village: VillageId): Promise<Verdict[]> {
  return (await Promise.all(mostCrowded(village).map(async ({ name, heard, seconds }) => {
    const together = make(heard, seconds);
    return Promise.all(MUST_BE_HEARD.map(async ({ sound, over }) => {
      const moments = heard.flatMap(({ cues }, i) => (cues.some((cue) => cue.sound === sound) ? [{ at: i * DT, lasts: Math.min(HEARD_WITHIN, lastsFor(sound)) }] : [])).filter(({ at, lasts }) => at + lasts < seconds);
      const [alone, others] = await Promise.all([make(heard.map((now) => part(now, true, sound, over)), seconds), make(heard.map((now) => part(now, false, sound, over)), seconds)]);
      return judgeCrowd(`${sound}, ${name}`, { alone, others, together: await together, moments, unbent: UNBENT });
    }));
  }))).flat();
}
const HEARD_WITHIN = 0.4; // seconds from its start in which a sound must stand out

/** Only a short sound, with the continuous one it is heard over, or everything but them. */
function part(heard: Heard, only: boolean, sound: ShortSound, over?: ContinuousSound): Heard {
  const tones = only ? silence().tones : { ...heard.tones };
  if (over) tones[over] = only ? heard.tones[over] : SILENT;
  return { ...heard, tones, cues: heard.cues.filter((cue) => (cue.sound === sound) === only) };
}

/** What the Score describes, made from its first moment for some seconds without being played: always the same, or, from a list, what it says at every step of a Journey. */
async function make(heard: Heard | readonly Heard[], seconds: number): Promise<Recording> {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE);
  const instruments = new Instruments(ctx, randomFrom(1)); // the Music is the same at every run
  const [first, ...next] = Array.isArray(heard) ? heard as readonly Heard[] : [heard as Heard], { song } = first.music;
  await Promise.all([instruments.ready, song && instruments.prepare(song)]);
  instruments.play(first);
  next.forEach((now, i) => void ctx.suspend((i + 1) * DT).then(() => { instruments.play(now); return ctx.resume(); }));
  const made = await ctx.startRendering();
  return { rate: RATE, left: made.getChannelData(0), right: made.getChannelData(1) };
}
