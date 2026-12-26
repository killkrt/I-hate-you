import atlasUrl from '../art/atlas.webp';
import airUrl from '../art/air.webp';
import reliefUrl from '../art/relief.webp';
import atlas from '../art/atlas.json' with { type: 'json' };

// The pictures are made by tools/art and described in atlas.json. Sizes are in
// world units: a person is about 24 tall. Sprites face right and stand on (0, 0).

export interface Point { x: number; y: number }
export interface Sprite {
  name: string;
  u: number; v: number; uw: number; vh: number; // where it is in the atlas, 0..1
  x: number; y: number; w: number; h: number; // its rectangle around the point it stands on
  points: Record<string, Point>; // for example where fire burns on it
}

interface Entry { at: number[]; rect: number[]; points?: Record<string, number[]> }

const sprites = new Map<string, Sprite>();
for (const [name, e] of Object.entries(atlas.sprites as Record<string, Entry>)) {
  const [ax, ay, aw, ah] = e.at, [x, y, w, h] = e.rect, points: Sprite['points'] = {};
  for (const [k, p] of Object.entries(e.points ?? {})) points[k] = { x: p[0], y: p[1] };
  sprites.set(name, { name, u: ax / atlas.width, v: ay / atlas.height, uw: aw / atlas.width, vh: ah / atlas.height, x, y, w, h, points });
}

export function sprite(name: string): Sprite {
  const s = sprites.get(name);
  if (!s) throw new Error(`No picture called "${name}": run "npm run art".`);
  return s;
}
/** The part of a sprite that shines by itself, if it has one. */
export const glowOf = (s: Sprite): Sprite | undefined => sprites.get(`${s.name}Glow`);

/** Every frame of an animation: name0, name1, ... */
export function frames(name: string): Sprite[] {
  const all: Sprite[] = [];
  while (sprites.has(name + all.length)) all.push(sprites.get(name + all.length)!);
  if (!all.length) throw new Error(`No pictures called "${name}0": run "npm run art".`);
  return all;
}

export interface Pictures { atlas: ImageBitmap; relief: ImageBitmap; air: ImageBitmap }

/** half: a quarter of the memory, for small screens. */
export async function loadPictures(half: boolean): Promise<Pictures> {
  const load = async (url: string, alpha: PremultiplyAlpha, shrink: boolean): Promise<ImageBitmap> => {
    const answer = await fetch(url);
    if (!answer.ok) throw new Error('The pictures of the game could not be loaded. Check the connection and reload the page.');
    const options: ImageBitmapOptions = { premultiplyAlpha: alpha, colorSpaceConversion: 'none' };
    if (shrink) Object.assign(options, { resizeWidth: atlas.width / 2, resizeHeight: atlas.height / 2, resizeQuality: 'medium' });
    return createImageBitmap(await answer.blob(), options);
  };
  const [a, relief, air] = await Promise.all([load(atlasUrl, 'premultiply', half), load(reliefUrl, 'none', half), load(airUrl, 'none', false)]);
  return { atlas: a, relief, air };
}
