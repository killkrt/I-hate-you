import { Instruments } from '../../src/sound/instruments.ts';
import type { Heard } from '../../src/sound/score.ts';
import { judge, notMade, secondsToMake, type Recording, type Verdict } from './measures.ts';
import { toMeasure } from './stage.ts';

// Runs in the windowless Chrome of the measuring command (tools/sound/measure.ts):
// every sound is made by the game's own Instruments on a context that only
// computes, so nothing is played, and then measured.

const RATE = 44100; // samples per second

/** One verdict per sound of the game, in the order of the Score's lists. */
export async function measureEverySound(): Promise<Verdict[]> {
  const verdicts: Verdict[] = [];
  for (const sound of toMeasure()) {
    const seconds = secondsToMake(sound);
    try {
      const [centre, left, right, small, large] = await Promise.all([sound.centre, sound.left, sound.right, sound.small, sound.large].map((heard) => heard && make(heard, seconds)));
      const elsewhere = await Promise.all(sound.elsewhere.map((heard) => make(heard, seconds)));
      verdicts.push(judge(sound, { centre: centre!, left, right, small, large, elsewhere }));
    } catch (error) { verdicts.push(notMade(sound, error)); }
  }
  return verdicts;
}

/** What the Score describes, made from its first moment for some seconds without being played. */
async function make(heard: Heard, seconds: number): Promise<Recording> {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE);
  const instruments = new Instruments(ctx);
  await instruments.ready;
  instruments.play(heard);
  const made = await ctx.startRendering();
  return { rate: RATE, left: made.getChannelData(0), right: made.getChannelData(1) };
}
