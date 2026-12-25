// The world simulation. Nothing in src/sim may import three.js or touch the DOM:
// the simulation must be able to run headless (tests, fast-forward, future RL training).

export const SEA_LEVEL = 0;
export const MIN_HEIGHT = -6;
export const MAX_HEIGHT = 30;

export class World {
  /** @param {number} size vertices per side; the terrain spans [0, size-1] on x and z */
  constructor(size) {
    this.size = size;
    this.heights = new Float32Array(size * size);
  }

  index(x, z) {
    return z * this.size + x;
  }

  heightAt(x, z) {
    return this.heights[this.index(x, z)];
  }

  /** Height at any point, interpolated between vertices. Coordinates are clamped to the map. */
  sampleHeight(x, z) {
    const max = this.size - 1;
    const cx = Math.min(max, Math.max(0, x));
    const cz = Math.min(max, Math.max(0, z));
    const x0 = Math.min(max - 1, Math.floor(cx));
    const z0 = Math.min(max - 1, Math.floor(cz));
    const tx = cx - x0;
    const tz = cz - z0;
    const h00 = this.heightAt(x0, z0);
    const h10 = this.heightAt(x0 + 1, z0);
    const h01 = this.heightAt(x0, z0 + 1);
    const h11 = this.heightAt(x0 + 1, z0 + 1);
    return (h00 * (1 - tx) + h10 * tx) * (1 - tz) + (h01 * (1 - tx) + h11 * tx) * tz;
  }

  /** Steepness at a vertex (height change per unit of distance). */
  slopeAt(x, z) {
    const max = this.size - 1;
    const xa = Math.max(0, x - 1);
    const xb = Math.min(max, x + 1);
    const za = Math.max(0, z - 1);
    const zb = Math.min(max, z + 1);
    const gx = (this.heightAt(xb, z) - this.heightAt(xa, z)) / (xb - xa);
    const gz = (this.heightAt(x, zb) - this.heightAt(x, za)) / (zb - za);
    return Math.hypot(gx, gz);
  }

  /**
   * Raise (amount > 0) or lower (amount < 0) the land under a round brush,
   * strongest at the centre and fading to nothing at the edge.
   * @returns {{x0:number,z0:number,x1:number,z1:number}|null} the changed vertex rectangle (inclusive)
   */
  modifyHeight(cx, cz, radius, amount) {
    const max = this.size - 1;
    const x0 = Math.max(0, Math.ceil(cx - radius));
    const x1 = Math.min(max, Math.floor(cx + radius));
    const z0 = Math.max(0, Math.ceil(cz - radius));
    const z1 = Math.min(max, Math.floor(cz + radius));
    if (x0 > x1 || z0 > z1 || radius <= 0) return null;

    const r2 = radius * radius;
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) {
        const d2 = (x - cx) * (x - cx) + (z - cz) * (z - cz);
        if (d2 >= r2) continue;
        const falloff = (1 - d2 / r2) ** 2;
        const i = this.index(x, z);
        const h = this.heights[i] + amount * falloff;
        this.heights[i] = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, h));
      }
    }
    return { x0, z0, x1, z1 };
  }
}
