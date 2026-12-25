export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Mulberry32: one step of a seeded generator. Returns the next seed and a value in 0..1. */
export function nextRandom(seed: number): [seed: number, value: number] {
  const a = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return [a, ((t ^ (t >>> 14)) >>> 0) / 4294967296];
}

export function randomFrom(seed: number): () => number {
  let s = seed;
  return () => {
    const [next, value] = nextRandom(s);
    s = next;
    return value;
  };
}
