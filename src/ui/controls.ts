import type { Input } from '../sim/types.ts';

type Hold = 'left' | 'right' | 'strike' | 'burst' | 'throw' | 'action';

const KEYS: Record<string, Hold> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  KeyJ: 'strike', KeyZ: 'strike', KeyK: 'burst', KeyX: 'burst', KeyL: 'throw', KeyC: 'throw',
  Space: 'action', KeyE: 'action',
};
// Standard gamepad: A acts, X strikes, B bursts, Y throws, left and right on the cross.
const PAD: Record<number, Hold> = { 0: 'action', 2: 'strike', 1: 'burst', 3: 'throw', 14: 'left', 15: 'right' };

/** What the same controls do while a screen is open. */
export type MenuCommand = 'left' | 'right' | 'up' | 'down' | 'press' | 'back';
// Enter and Space are missing because the browser already presses the chosen button with them.
const MENU_KEYS: Record<string, MenuCommand> = {
  ArrowLeft: 'left', ArrowUp: 'up', KeyA: 'left', KeyW: 'up',
  ArrowRight: 'right', ArrowDown: 'down', KeyD: 'right', KeyS: 'down',
};

/** One control scheme for keyboard, touch and gamepad. */
export class Controls {
  private readonly keys = new Set<Hold>();
  private readonly fingers = new Map<number, Hold>();
  private mouse: Hold | undefined;
  private readonly pad: HTMLElement;
  private readonly buttons: HTMLElement[];
  private startWasDown = false;
  private padHolds = new Set<Hold>();
  private padMenu = new Set<MenuCommand>();
  private stale = new Set<Hold>(); // gamepad buttons that answered a screen: they count again once lifted
  onTouch: () => void = () => {};
  onPause: () => void = () => {};
  onMenu: (command: MenuCommand) => void = () => {};

  constructor(touchLayer: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) this.onPause(); return; }
      // a key kept down must not press one screen after another
      if (e.repeat && e.target instanceof HTMLButtonElement && (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space')) { e.preventDefault(); return; }
      const command = MENU_KEYS[e.code];
      if (command && e.target instanceof HTMLInputElement) e.preventDefault(); // the browser would move a slider by itself too
      if (command && !e.repeat) this.onMenu(command);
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
    // Fingers are followed with touch events: a phone may cancel the pointer events of a long press,
    // or start a gesture of its own, while a prevented touch stays with the game until it is lifted.
    const follow = (e: TouchEvent): void => {
      e.preventDefault();
      for (const finger of e.changedTouches) {
        const hold = e.type === 'touchstart' ? this.holdAt(finger.target, finger.clientX) : this.steer(this.fingers.get(finger.identifier), finger.clientX);
        if (hold) this.fingers.set(finger.identifier, hold);
      }
      const down = new Set([...e.touches].map((finger) => finger.identifier));
      for (const id of this.fingers.keys()) if (!down.has(id)) this.fingers.delete(id);
      this.show();
    };
    for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const) touchLayer.addEventListener(type, follow, { passive: false });
    // a mouse or a pen on the same buttons
    touchLayer.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') { this.mouse = this.holdAt(e.target, e.clientX); this.show(); } });
    addEventListener('pointermove', (e) => { if (this.mouse && e.pointerType !== 'touch') { this.mouse = this.steer(this.mouse, e.clientX); this.show(); } });
    for (const type of ['pointerup', 'pointercancel'] as const) addEventListener(type, (e) => { if (this.mouse && e.pointerType !== 'touch') { this.mouse = undefined; this.show(); } });
  }

  private holdAt(target: EventTarget | null, x: number): Hold | undefined {
    if (!(target instanceof Element)) return undefined;
    if (this.pad.contains(target)) return this.steer('left', x);
    return target.closest<HTMLElement>('[data-hold]')?.dataset.hold as Hold | undefined;
  }

  /** The thumb can slide between left and right without lifting. Other buttons stay held. */
  private steer(hold: Hold | undefined, x: number): Hold | undefined {
    if (hold !== 'left' && hold !== 'right') return hold;
    const box = this.pad.getBoundingClientRect();
    return x < box.left + box.width / 2 ? 'left' : 'right';
  }

  release(): void {
    this.keys.clear();
    this.fingers.clear();
    this.mouse = undefined;
    for (const hold of ['action', 'burst'] as const) if (this.padHolds.has(hold)) this.stale.add(hold);
    this.show();
  }

  private pressed(): Set<Hold> {
    const held = new Set(this.fingers.values());
    if (this.mouse) held.add(this.mouse);
    return held;
  }

  private show(): void {
    const held = this.pressed();
    for (const side of this.pad.children) side.classList.toggle('on', held.has((side as HTMLElement).dataset.side === '1' ? 'right' : 'left'));
    for (const b of this.buttons) b.classList.toggle('on', held.has(b.dataset.hold as Hold));
  }

  read(): Input {
    const holds = new Set<Hold>(), menu = new Set<MenuCommand>();
    let start = false;
    for (const pad of navigator.getGamepads?.() ?? []) {
      if (!pad?.connected) continue;
      for (const [index, hold] of Object.entries(PAD)) if (pad.buttons[Number(index)]?.pressed) holds.add(hold);
      if (pad.axes[0] < -0.4) holds.add('left');
      if (pad.axes[0] > 0.4) holds.add('right');
      if (pad.axes[1] < -0.4 || pad.buttons[12]?.pressed) menu.add('up');
      if (pad.axes[1] > 0.4 || pad.buttons[13]?.pressed) menu.add('down');
      start ||= !!pad.buttons[9]?.pressed;
    }
    if (holds.has('left')) menu.add('left');
    if (holds.has('right')) menu.add('right');
    if (holds.has('action')) menu.add('press');
    if (holds.has('burst')) menu.add('back');
    const pressed = [...menu].filter((command) => !this.padMenu.has(command));
    this.padHolds = holds;
    this.padMenu = menu;
    for (const hold of this.stale) if (!holds.has(hold)) this.stale.delete(hold);
    for (const command of pressed) this.onMenu(command);
    if (start && !this.startWasDown) this.onPause();
    this.startWasDown = start;
    const held = new Set<Hold>([...this.keys, ...this.pressed(), ...[...holds].filter((hold) => !this.stale.has(hold))]);
    const move = Number(held.has('right')) - Number(held.has('left')) as Input['move'];
    return { move, strike: held.has('strike'), burst: held.has('burst'), throw: held.has('throw'), action: held.has('action') };
  }
}
