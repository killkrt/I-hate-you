import type { Batch } from './batch.ts';

// Soft dots, puffs, numbers and signs: small shapes painted once when the game starts.

const CELL = 64, NAMES = ['dot', 'puff', 'marker', 'moon', 'aim', 'hammer', ...'0123456789+-'] as const;
export type Glyph = (typeof NAMES)[number] | string;

export function paintGlyphs(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CELL * NAMES.length;
  canvas.height = CELL;
  const c = canvas.getContext('2d')!, half = CELL / 2;
  c.fillStyle = c.strokeStyle = '#fff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `700 ${CELL * 0.8}px ${getComputedStyle(document.body).fontFamily}`; // the font of the rest of the game
  NAMES.forEach((name, i) => {
    c.save();
    c.translate(i * CELL + half, half);
    const soft = (r: number, inner: number, strength: number): void => {
      const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, `rgb(255 255 255 / ${strength})`);
      g.addColorStop(inner, `rgb(255 255 255 / ${strength * 0.45})`);
      g.addColorStop(1, 'rgb(255 255 255 / 0)');
      c.fillStyle = g;
      c.fillRect(-half + 1, -half + 1, CELL - 2, CELL - 2);
    };
    if (name === 'dot') soft(half - 2, 0.35, 1);
    else if (name === 'puff') soft(half - 2, 0.6, 0.8);
    else if (name === 'marker') {
      c.lineWidth = 6;
      c.lineCap = c.lineJoin = 'round';
      c.beginPath(); c.moveTo(-15, -7); c.lineTo(0, 9); c.lineTo(15, -7); c.stroke();
    } else if (name === 'moon') {
      c.beginPath(); c.arc(0, 0, 20, 0, 7); c.fill();
      c.globalCompositeOperation = 'destination-out';
      c.beginPath(); c.arc(11, -7, 17, 0, 7); c.fill();
    } else if (name === 'aim') {
      c.lineWidth = 5;
      for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(0, 0, 18, k * 1.571 + 0.35, k * 1.571 + 1.22); c.stroke(); }
    } else if (name === 'hammer') {
      c.rotate(0.6);
      c.fillRect(-3.5, -8, 7, 30);
      c.fillRect(-15, -20, 30, 13);
    } else c.fillText(name === '-' ? '\u2212' : name, 0, 3);
    c.restore();
  });
  return canvas;
}

/** solid 0 adds light, 1 covers what is behind. */
export function drawGlyph(out: Batch, glyph: Glyph, x: number, y: number, w: number, h: number, r: number, g: number, b: number, alpha: number, solid: number): void {
  const i = NAMES.indexOf(glyph as (typeof NAMES)[number]);
  if (i < 0) return;
  out.quad(x - w / 2, y - h / 2, w, 0, 0, h, i / NAMES.length, 0, 1 / NAMES.length, 1, [r, g, b, alpha, solid, 0, 0, 0]);
}

/** A drop of Rain, drawn as the streak it leaves: `long` tall, leaning back by `lean` for every unit it falls. */
export function dropGlyph(out: Batch, x: number, y: number, long: number, lean: number, r: number, g: number, b: number, alpha: number): void {
  const wide = 1.8;
  out.quad(x - wide / 2, y, wide, 0, -long * lean, long, NAMES.indexOf('dot') / NAMES.length, 0, 1 / NAMES.length, 1, [r, g, b, alpha, 0.6, 0, 0, 0]);
}
