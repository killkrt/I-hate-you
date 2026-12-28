import type { VillageId } from '../../src/sim/campaign.ts';
import { CFG } from '../../src/sim/config.ts';
import { addFollower } from '../../src/sim/followers.ts';
import { createJourney } from '../../src/sim/journey.ts';
import { lerp } from '../../src/sim/math.ts';
import { spawnShade } from '../../src/sim/shades.ts';
import { VILLAGES } from '../../src/sim/villages.ts';
import { Score, type Heard } from '../../src/sound/score.ts';

// PROTOTYPE. A moment of a Journey as the page sets it, read by the game's own Score: so the songs follow it
// here exactly as they would in the game.

export const CYCLE = CFG.DAY + CFG.NIGHT, MOST_SHADES = 24, SCREEN = 356; // the width of a 16:9 screen, in world units
export interface Scene {
  clock: number; // seconds since dawn: the Night begins at CFG.DAY
  shades: number; // Prowlers, half on each side
  distance: number; // how far they are from the Bearer, in screens: 0.5 is the edge
  torch: number; load: number; defence: number;
}

export function read(village: VillageId, scene: Scene): Heard {
  const j = createJourney(1, VILLAGES[village]), score = new Score(() => 0.5), listener = { x: j.bearer.x, width: SCREEN }, clock = scene.clock % CYCLE;
  j.phase = clock < CFG.DAY ? 'day' : 'night';
  j.clock = clock < CFG.DAY ? clock : clock - CFG.DAY;
  j.cart.x = j.bearer.x;
  j.rains = [];
  j.load = scene.load;
  j.bearer.torch = scene.torch;
  addFollower(j, 'guard', j.bearer.x);
  for (let i = 0; i < Math.round(scene.shades); i++) spawnShade(j, 'prowler', j.bearer.x + (i % 2 ? 1 : -1) * Math.max(1, scene.distance * SCREEN));
  if (scene.defence < 1) { // the Score has to see it whole before it gives way
    score.read(j, [], listener);
    for (const follower of j.followers) follower.hp *= scene.defence;
  }
  return score.read(j, [], listener);
}

export const SCENES: readonly { name: string; scene: Scene }[] = [
  { name: 'Quiet Day', scene: { clock: 45, shades: 0, distance: 0.2, torch: 8, load: 19, defence: 1 } },
  { name: 'Rich Day', scene: { clock: 45, shades: 0, distance: 0.2, torch: 8, load: 60, defence: 1 } },
  { name: 'Nightfall', scene: { clock: 96, shades: 0, distance: 0.2, torch: 8, load: 25, defence: 1 } },
  { name: 'First Shades', scene: { clock: 110, shades: 4, distance: 0.3, torch: 7, load: 25, defence: 1 } },
  { name: 'Battle, holding', scene: { clock: 140, shades: 16, distance: 0.1, torch: 6, load: 25, defence: 0.95 } },
  { name: 'Battle, breaking', scene: { clock: 150, shades: 16, distance: 0.1, torch: 5, load: 14, defence: 0.15 } },
  { name: 'Torch almost out', scene: { clock: 150, shades: 16, distance: 0.1, torch: 0.6, load: 14, defence: 0.5 } },
  { name: 'Last Fire', scene: { clock: 165, shades: 6, distance: 0.2, torch: 3, load: 2, defence: 0.2 } },
  { name: 'Dawn', scene: { clock: 189, shades: 0, distance: 0.2, torch: 5, load: 12, defence: 0.5 } },
];

/** A Night in two minutes: what the scene is at each of these seconds; in between it moves evenly. */
const NIGHT: readonly (readonly [at: number, scene: Scene])[] = [
  [0, { clock: 50, shades: 0, distance: 0.8, torch: 8, load: 30, defence: 1 }],
  [18, { clock: 74, shades: 0, distance: 0.8, torch: 8, load: 30, defence: 1 }],
  [30, { clock: 95, shades: 0, distance: 0.8, torch: 8, load: 28, defence: 1 }],
  [42, { clock: 107, shades: 2, distance: 0.8, torch: 8, load: 28, defence: 1 }],
  [56, { clock: 121, shades: 9, distance: 0.3, torch: 6, load: 26, defence: 0.85 }],
  [68, { clock: 134, shades: 16, distance: 0.15, torch: 5, load: 22, defence: 0.6 }],
  [78, { clock: 146, shades: 20, distance: 0.1, torch: 2.6, load: 14, defence: 0.25 }],
  [84, { clock: 153, shades: 20, distance: 0.1, torch: 0.4, load: 10, defence: 0.15 }],
  [88, { clock: 157, shades: 17, distance: 0.1, torch: 0.3, load: 10, defence: 0.15 }],
  [91, { clock: 160, shades: 14, distance: 0.1, torch: 7, load: 5, defence: 0.15 }],
  [102, { clock: 178, shades: 6, distance: 0.3, torch: 5, load: 5, defence: 0.15 }],
  [108, { clock: 189, shades: 0, distance: 0.6, torch: 6, load: 5, defence: 0.15 }],
  [122, { clock: CYCLE + 25, shades: 0, distance: 0.8, torch: 8, load: 8, defence: 0.3 }],
];

/** The scene this many seconds into that Night; none once it is over. */
export function nightAt(seconds: number): Scene | null {
  const next = NIGHT.findIndex(([at]) => at > seconds);
  if (next < 1) return null;
  const [from, a] = NIGHT[next - 1], [to, b] = NIGHT[next], t = (seconds - from) / (to - from);
  return Object.fromEntries((Object.keys(a) as (keyof Scene)[]).map((key) => [key, lerp(a[key], b[key], t)])) as unknown as Scene;
}
