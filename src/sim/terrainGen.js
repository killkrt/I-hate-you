import { MIN_HEIGHT } from './world.js';

function hash2(ix, iz, seed) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(seed + 1, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

function valueNoise(x, z, seed) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const tx = smooth(x - ix);
  const tz = smooth(z - iz);
  const a = hash2(ix, iz, seed);
  const b = hash2(ix + 1, iz, seed);
  const c = hash2(ix, iz + 1, seed);
  const d = hash2(ix + 1, iz + 1, seed);
  return (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz;
}

/** Layered noise in [0, 1]. */
function fractalNoise(x, z, seed) {
  let sum = 0;
  let amplitude = 1;
  let total = 0;
  let frequency = 1;
  for (let octave = 0; octave < 5; octave++) {
    sum += valueNoise(x * frequency, z * frequency, seed + octave * 101) * amplitude;
    total += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }
  return sum / total;
}

/**
 * Fill the world with an island: flat lowlands (room for a village), a few mountains,
 * sea all around. The same seed always gives the same island.
 */
export function generateTerrain(world, seed = 1) {
  const { size } = world;
  const half = (size - 1) / 2;
  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) {
      const n = fractalNoise((x / size) * 4, (z / size) * 4, seed);
      const e = n - 0.36;
      const land = e > 0 ? e ** 1.5 * 60 : e * 20;
      const d = Math.hypot(x - half, z - half) / half;
      const t = Math.min(1, Math.max(0, (d - 0.5) / 0.5));
      const island = 1 - smooth(t);
      world.heights[world.index(x, z)] = MIN_HEIGHT + (land - MIN_HEIGHT) * island;
    }
  }
}
