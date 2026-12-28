import { CFG } from '../sim/config.ts';
import { addFollower, FIRST_COMPANION } from '../sim/followers.ts';
import { IMPROVEMENT_IDS, torchSize, type ImprovementId } from '../sim/improvements.ts';
import { createJourney } from '../sim/journey.ts';
import type { Journey, ShadeKind, Side } from '../sim/types.ts';
import type { Frame, Scene } from './scene.ts';

/** What each Improvement looks like on the Road, for the screen where it is bought. */
export type Previews = Record<ImprovementId, HTMLCanvasElement>;

const CART = 300; // where the Cart stands in every one of them: level ground, away from the start
const CLIMB = 1230; // the middle of a long climb

/** A moment made up for the picture. Nothing of it is ever played. */
function stage(improvement: ImprovementId, night: boolean, at = CART): Journey {
  const j = createJourney(1, undefined, [improvement]);
  j.things = [];
  j.followers = [];
  j.outcome = 'lost'; // over, so that no sign is drawn; the Fire burns as long as there is a Load
  j.cart.x = at;
  j.clock = 40; // the middle of a Day or of a Night
  if (night) { j.phase = 'night'; j.cart.camped = true; }
  return j;
}
function addShade(j: Journey, kind: ShadeKind, x: number, face: Side): void {
  j.shades.push({ id: j.nextId++, kind, x, hp: CFG.SHADES[kind].hp, cooldown: 0, loot: 0, arm: 0, face });
}

const STAGES: Record<ImprovementId, () => [Journey, Frame]> = {
  barricades: () => {
    const j = stage('barricades', true), x = CART + CFG.BARRICADE.distance;
    j.barricades.push({ side: 1, x, hp: CFG.BARRICADE.hp * CFG.BARRICADE.sturdier });
    j.bearer.x = x - 42; // just out of the picture: only the light of the Torch is seen
    addShade(j, 'prowler', x + 19, -1);
    addShade(j, 'brute', x + 36, -1);
    return [j, { x: x + 11, wide: 70 }];
  },
  torch: () => {
    const j = stage('torch', true);
    j.bearer.x = CART + 230; // alone in the dark
    j.bearer.torch = torchSize(j);
    return [j, { x: j.bearer.x + 3, wide: 116 }];
  },
  lamplighters: () => {
    const j = stage('lamplighters', true);
    const x = CART + 230; // far from the Cart, where the places for the barricades would be marked
    j.bearer.x = CART - 60;
    addFollower(j, 'lamplighter', x);
    addShade(j, 'prowler', x + 30, -1);
    return [j, { x: x + 11, wide: 84 }];
  },
  companion: () => {
    const j = stage('companion', false);
    j.bearer.x = CART + 62;
    addFollower(j, FIRST_COMPANION, j.bearer.x - 19);
    return [j, { x: j.bearer.x - 12, wide: 100 }];
  },
  wheels: () => {
    const j = stage('wheels', false, CLIMB);
    j.bearer.x = CLIMB - 200; // out of the picture
    return [j, { x: CLIMB, wide: 110 }];
  },
  throw: () => {
    const j = stage('throw', true), x = CART + 230; // far from the Cart, in the dark
    j.bearer.x = x - 60;
    addShade(j, 'hurler', x + 14, -1);
    j.thrown.push({ id: j.nextId++, from: j.bearer.x, x: x - 14, target: j.shades[0].id, to: x + 14 });
    return [j, { x, wide: 100 }];
  },
};

/** Has the Scene draw them all. It forgets what it was showing: `reset` it afterwards. */
export const takePreviews = (scene: Scene): Previews =>
  Object.fromEntries(IMPROVEMENT_IDS.map((id) => [id, scene.photograph(...STAGES[id]())])) as Previews;
