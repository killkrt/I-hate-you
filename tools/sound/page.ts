import { VILLAGE_IDS } from '../../src/sim/campaign.ts';
import { VILLAGES } from '../../src/sim/villages.ts';
import { Speakers } from '../../src/sound/instruments.ts';
import { CONTINUOUS_SOUNDS, Score, silence, type ContinuousSound, type Heard, type ShortSound } from '../../src/sound/score.ts';
import { CANDIDATES, type Candidate } from './candidates.ts';
import { hear, LARGEST, SOUNDS, usualSetting, type Setting } from './stage.ts';

// The sound test page: every sound of the game with a button, and controls for what
// a sound depends on, to judge each one by ear without playing up to it.
// Development only: opened with #sound, in place of the game.
// The page decides nothing about what is heard. It sets a Journey (stage.ts), the
// Score reads it, and the game's own Instruments play what the Score says.

const STYLE = `
#sound-test { position: fixed; inset: 0; overflow: auto; padding: 12px max(16px, env(safe-area-inset-right)) 16px max(16px, env(safe-area-inset-left)); background: #0b0a0e; color: var(--pale); font: 18px/1.3 var(--text);
  display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 10px 28px; align-content: start; }
#sound-test, #sound-test * { touch-action: pan-y; } /* taller than a phone: it can be scrolled */
#sound-test header { grid-column: 1 / -1; display: flex; gap: 20px; align-items: baseline; }
#sound-test h1 { margin: 0; font: 700 26px/1.1 var(--title); letter-spacing: .04em; color: var(--fire); white-space: nowrap; }
#sound-test h2 { margin: 8px 0 4px; font: 700 15px/1.2 var(--title); letter-spacing: .06em; color: var(--dim); }
#sound-test h2:first-child { margin-top: 0; }
#sound-test .state { flex: 1; min-width: 0; margin: 0; color: var(--dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } /* one line whatever it says: nothing below it moves under a finger */
#sound-test .row { display: flex; flex-wrap: wrap; gap: 8px; }
#sound-test button { min-width: 88px; min-height: 48px; padding: 6px 14px; background: rgb(255 255 255 / .06); color: var(--pale); border: 1px solid rgb(255 255 255 / .3); border-radius: 8px; font: 700 17px/1.2 var(--title); letter-spacing: .03em; }
#sound-test .sounds button { border-color: var(--fire); }
#sound-test button:active { background: rgb(255 179 71 / .32); }
#sound-test button[aria-pressed=true] { background: var(--fire); border-color: var(--fire); color: #1a0f04; }
#sound-test button:focus-visible, #sound-test input:focus-visible { outline: 3px solid var(--pale); outline-offset: 2px; }
#sound-test label { display: grid; grid-template-columns: 1fr auto; gap: 0 12px; align-items: baseline; }
#sound-test label input { grid-column: 1 / -1; width: 100%; height: 40px; margin: 0; accent-color: var(--fire); }
#sound-test output { color: var(--fire); }
#sound-test .source { margin: 4px 0 0; color: var(--dim); font-size: 15px; overflow-wrap: anywhere; }
#sound-test .heard { margin: 0; white-space: pre-wrap; }
`;

/** A name as the Score writes it, in words: throwLands becomes Throw lands. */
const words = (name: string): string => name.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`).replace(/^./, (letter) => letter.toUpperCase());

const isContinuous = (sound: ShortSound | ContinuousSound): sound is ContinuousSound => (CONTINUOUS_SOUNDS as readonly string[]).includes(sound);

const BURNS_FOR = 20; // seconds the Torch takes to burn down here

type Child = Node | string;
function make<K extends keyof HTMLElementTagNameMap>(tag: K, set: Partial<HTMLElementTagNameMap[K]> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const element = Object.assign(document.createElement(tag), set);
  element.append(...children);
  return element;
}

/** Shows the page over everything else and plays what it is asked for. */
export function openSoundTest(): void {
  const setting: Setting = usualSetting(), score = new Score(), speakers = new Speakers();
  const on = new Set<ContinuousSound>(); // the continuous sounds switched on
  let waiting: { sound: ShortSound; until: number } | null = null; // a short sound asked for before the browser let any sound start
  let burning: number | null = null; // when the Torch was last seen burning down, since its button was pressed
  let last: { sound: ShortSound; heard: Heard } | null = null; // the last short sound started, and what the Score said of it
  const chosen = new Map(CANDIDATES.map(({ sound, among }) => [sound, among[0]])); // the recordings each of these sounds is played from
  let pressedAt: number | null = null; // when the page was first pressed

  const state = make('p', { className: 'state', role: 'status' }), told = make('p', { className: 'heard' });
  const refresh: Array<() => void> = []; // what shows the setting again after it changed

  /** Buttons of which one is chosen, for a part of the setting. */
  function choice<T>(title: string, options: readonly T[], label: (option: T) => string, chosen: () => T, choose: (option: T) => void): Child[] {
    const buttons = options.map((option) => {
      const button = make('button', { type: 'button', textContent: label(option) });
      button.onclick = () => { choose(option); show(); };
      refresh.push(() => button.setAttribute('aria-pressed', String(chosen() === option)));
      return button;
    });
    return [make('h2', {}, title), make('div', { className: 'row' }, ...buttons)];
  }

  /** The recordings a sound can be played from: choosing one plays it. */
  function compare(sound: ShortSound | ContinuousSound, among: readonly Candidate[]): Child[] {
    const source = make('p', { className: 'source' }), now = (): Candidate => chosen.get(sound)!;
    refresh.push(() => { source.textContent = `From ${now().source}`; });
    return [...choice(`${words(sound)}: choose one and hear it`, among, ({ name }) => name, now, (candidate) => { chosen.set(sound, candidate); void tryOut(sound, candidate); }), source];
  }

  /** A slider for a number of the setting, with what it stands for beside it. */
  function slider(title: string, key: 'load' | 'torch' | 'shades' | 'distance', step: number, says: (value: number) => string): Child {
    const input = make('input', { type: 'range', min: '0', max: String(LARGEST[key]), step: String(step) }), value = make('output');
    input.oninput = () => { setting[key] = Number(input.value); show(); };
    refresh.push(() => { input.value = String(setting[key]); value.textContent = says(setting[key]); });
    return make('label', {}, title, value, input);
  }

  const soundButtons = SOUNDS.map((sound) => {
    const button = make('button', { type: 'button', textContent: words(sound.name) });
    button.dataset.sound = sound.name;
    if (sound.lasts === undefined) {
      const name = sound.name;
      button.onclick = () => { if (!on.delete(name)) on.add(name); show(); };
      refresh.push(() => button.setAttribute('aria-pressed', String(on.has(name))));
    } else {
      const name = sound.name;
      button.onclick = () => { waiting = { sound: name, until: performance.now() + 1000 }; play(); };
    }
    return { sound, button };
  });
  const buttonsOf = (short: boolean): HTMLElement[] => soundButtons.filter(({ sound }) => (sound.lasts !== undefined) === short).map(({ button }) => button);

  const burn = make('button', { type: 'button', textContent: 'Burn the Torch down' });
  burn.onclick = () => { on.add('torch'); setting.torch = LARGEST.torch; burning = performance.now(); show(); };

  const page = make('div', { id: 'sound-test' },
    make('style', {}, STYLE),
    make('header', {}, make('h1', {}, 'Sound test'), state),
    make('section', { className: 'sounds' },
      make('h2', {}, 'Short: play once'), make('div', { className: 'row' }, ...buttonsOf(true)),
      make('h2', {}, 'Continuous: on or off'), make('div', { className: 'row' }, ...buttonsOf(false)),
    ),
    make('section', { className: 'sounds' }, ...CANDIDATES.flatMap(({ sound, among }) => compare(sound, among))),
    make('section', { className: 'setting' },
      ...choice('Side', [-1, 1] as const, (side) => (side < 0 ? 'Left' : 'Right'), () => setting.side, (side) => { setting.side = side; }),
      slider('Distance', 'distance', 0.05, (distance) => `${distance.toFixed(2)} screens`), // from the centre of the screen
      slider('Load', 'load', 1, (load) => String(load)),
      slider('Fire in the Torch', 'torch', 0.1, (torch) => torch.toFixed(1)),
      burn,
      slider('Shades of each kind, on each side', 'shades', 1, (shades) => String(shades)),
    ),
    make('section', { className: 'setting' },
      ...choice('Village', VILLAGE_IDS, (id) => VILLAGES[id].name, () => setting.village, (id) => { setting.village = id; }),
      ...choice('Day or Night', [false, true], (night) => (night ? 'Night' : 'Day'), () => setting.night, (night) => { setting.night = night; }),
      ...choice('The Cart', [false, true], (stoked) => (stoked ? 'Stoked' : 'Not Stoked'), () => setting.stoked, (stoked) => { setting.stoked = stoked; }),
      ...choice('The Journey', ['travelling', 'arrived', 'lost'] as const, (outcome) => words(outcome), () => setting.outcome, (outcome) => { setting.outcome = outcome; }),
      make('h2', {}, 'The Score says'), told,
    ),
  );

  /** Has a sound played from these recordings from now on, and plays it: once, or until it is switched off. */
  async function tryOut(sound: ShortSound | ContinuousSound, { takes, counts }: Candidate): Promise<void> {
    if (sound === 'torch') score.counts = !!counts;
    if (isContinuous(sound)) { on.add(sound); show(); }
    await speakers.tryOut(sound, takes);
    if (isContinuous(sound)) return;
    waiting = { sound, until: performance.now() + 1000 };
    play();
  }

  /** Starts the short sound that is waiting, as soon as the browser lets sound start; one asked for too long ago is dropped. */
  function play(): void {
    if (!waiting || !speakers.running) return;
    const { sound, until } = waiting;
    waiting = null;
    if (performance.now() > until) return;
    const heard = hear(score, setting, { start: sound, on: [...on] });
    speakers.play(heard);
    last = { sound, heard };
    show();
  }

  /** The setting as it is now, and what the Score says is heard with it. */
  function show(): void {
    for (const again of refresh) again();
    const lines = [...on].map((sound) => {
      const { level, side, body, broken, pace } = hear(score, setting, { on: [sound] }).tones[sound];
      return `${words(sound)}: level ${level.toFixed(2)}, side ${side.toFixed(2)}, body ${body.toFixed(2)}, broken ${broken.toFixed(2)}, pace ${pace.toFixed(2)}`;
    });
    if (last) {
      const cue = last.heard.cues[0];
      lines.unshift(`${words(last.sound)}: ${cue ? `side ${cue.side.toFixed(2)}, loudness ${cue.loudness.toFixed(2)}, pitch ${cue.pitch.toFixed(2)}` : 'not heard with this setting'}`);
    }
    told.textContent = lines.length ? lines.join('\n') : 'Nothing yet';
  }

  /** Lets the Torch burn from full to nothing, much faster than in a Journey. */
  function burnDown(): void {
    if (burning === null) return;
    const now = performance.now(), before = Math.ceil(setting.torch);
    setting.torch = Math.max(0, setting.torch - LARGEST.torch * (now - burning) / 1000 / BURNS_FOR);
    burning = setting.torch > 0 ? now : null;
    if (score.counts && Math.ceil(setting.torch) < before) waiting = { sound: 'torchDown', until: now + 1000 };
    show();
  }

  /** The continuous sounds follow the setting at every frame, as they follow the Journey in the game. */
  function frame(): void {
    requestAnimationFrame(frame);
    burnDown();
    play();
    speakers.play(hear(score, setting, { on: [...on] }));
    const slow = pressedAt !== null && performance.now() > pressedAt + 1000; // a browser takes a moment to start its sound
    const now = speakers.running ? 'Sound is on' : slow ? 'No sound from this browser' : 'Sound starts with the first press';
    if (state.textContent !== now) state.textContent = now;
  }

  // Browsers allow sound only after a press: any press on the page starts it.
  for (const type of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'] as const) addEventListener(type, () => { pressedAt ??= performance.now(); speakers.start(); }, { capture: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) speakers.play(silence()); }); // no frame while hidden: nothing goes on behind the author's back
  document.body.append(page);
  document.title = 'Sound test';
  show();
  frame();
}
