import { makeMatter } from './matter.ts';

// Computes the matter of the Music away from the game, which goes on drawing meanwhile.
// Asked with the samples per second, it answers once.

addEventListener('message', ({ data: rate }: MessageEvent<number>) => {
  const made = makeMatter(rate), all = [...Object.values(made.blows).flat(), ...Object.values(made.broken).flat(), ...made.cloud, ...made.dust, ...made.hall];
  postMessage(made, { transfer: all.map((samples) => samples.buffer) }); // handed over, not copied
});
