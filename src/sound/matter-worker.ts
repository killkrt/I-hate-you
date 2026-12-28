import { makeMatter, type SongName } from './matter.ts';

// Computes the matter of a Song away from the game, which goes on drawing meanwhile.
// Asked with the Song and the samples per second, it answers once.

addEventListener('message', ({ data: { song, rate } }: MessageEvent<{ song: SongName; rate: number }>) => {
  const made = makeMatter(song, rate), all = [made.whole, made.broken, made.textures].flatMap((of) => Object.values(of).flat()).concat(made.hall);
  postMessage(made, { transfer: all.map((samples) => samples.buffer) }); // handed over, not copied
});
