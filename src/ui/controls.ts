import type { Input } from '../sim/types.ts';

type Hold = 'left' | 'right' | 'strike' | 'burst' | 'throw' | 'action';

const KEYS: Record<string, Hold> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  KeyJ: 'strike', KeyZ: 'strike', KeyK: 'burst', KeyX: 'burst', KeyL: 'throw', KeyC: 'throw',
  Space: 'action', KeyE: 'action',
};
// Standard gamepad: A acts, X strikes, B bursts, Y throws, left and right on the cross.
const PAD: Record<number, Hold> = { 0: 'action', 2: 'strike', 1: 'burst', 3: 'throw', 14: 'left', 15: 'right' };

/** One control scheme for keyboard, touch and gamepad. */
export class Controls {
  private readonly keys = new Set<Hold>();
  private readonly pointers = new Map<number, Hold>();
  private readonly pad: HTMLElement;
  private readonly buttons: HTMLElement[];
  private startWasDown = false;
  onTouch: () => void = () => {};
  onPause: () => void = () => {};

  constructor(touchLayer: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) this.onPause(); return; }
      const hold = KEYS[e.code];
      if (!hold || (e.target instanceof HTMLButtonElement && e.code === 'Space')) return;
      e.preventDefault();
      if (!e.repeat) this.keys.add(hold);
    });
    addEventListener('keyup', (e) => { const hold = KEYS[e.code]; if (hold) this.keys.delete(hold); });
    addEventListener('blur', () => this.release());
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') this.onTouch(); }, { capture: true });

    this.pad = touchLayer.querySelector('#pad')!;
    this.buttons = [...touchLayer.querySelectorAll<HTMLElement>('[data-hold]')];
    // The thumb can slide between left and right without lifting.
    const steer = (e: PointerEvent): void => {
      const box = this.pad.getBoundingClientRect();
      this.pointers.set(e.pointerId, e.clientX < box.left + box.width / 2 ? 'left' : 'right');
      this.show();
    };
    this.pad.addEventListener('pointerdown', (e) => { this.pad.setPointerCapture(e.pointerId); steer(e); });
    this.pad.addEventListener('pointermove', (e) => { if (this.pointers.has(e.pointerId)) steer(e); });
    for (const button of this.buttons) {
      button.addEventListener('pointerdown', (e) => {
        button.setPointerCapture(e.pointerId);
        this.pointers.set(e.pointerId, button.dataset.hold as Hold);
        this.show();
      });
    }
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      touchLayer.addEventListener(type, (e) => { this.pointers.delete(e.pointerId); this.show(); });
    }
  }

  release(): void {
    this.keys.clear();
    this.pointers.clear();
    this.show();
  }

  private show(): void {
    const held = new Set(this.pointers.values());
    for (const side of this.pad.children) side.classList.toggle('on', held.has((side as HTMLElement).dataset.side === '1' ? 'right' : 'left'));
    for (const b of this.buttons) b.classList.toggle('on', held.has(b.dataset.hold as Hold));
  }

  read(): Input {
    const held = new Set<Hold>([...this.keys, ...this.pointers.values()]);
    let start = false;
    for (const pad of navigator.getGamepads?.() ?? []) {
      if (!pad?.connected) continue;
      for (const [index, hold] of Object.entries(PAD)) if (pad.buttons[Number(index)]?.pressed) held.add(hold);
      if (pad.axes[0] < -0.4) held.add('left');
      if (pad.axes[0] > 0.4) held.add('right');
      start ||= !!pad.buttons[9]?.pressed;
    }
    if (start && !this.startWasDown) this.onPause();
    this.startWasDown = start;
    const move = Number(held.has('right')) - Number(held.has('left')) as Input['move'];
    return { move, strike: held.has('strike'), burst: held.has('burst'), throw: held.has('throw'), action: held.has('action') };
  }
}
