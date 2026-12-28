import type { Previews } from '../render/previews.ts';
import { isTravelling, type Forecast } from '../sim/cart.ts';
import { companionsOf, fireToSpend, improvementsOf, villagesOf, type Campaign, type Destination, type Offer, type VillageId } from '../sim/campaign.ts';
import { CFG } from '../sim/config.ts';
import { canSpend, LOW_LOAD } from '../sim/fire.ts';
import { torchSize, type ImprovementId } from '../sim/improvements.ts';
import { deliveredFire } from '../sim/journey.ts';
import { inLight } from '../sim/light.ts';
import { justWarned } from '../sim/rain.ts';
import { groundAt, heightAt, isSheltered } from '../sim/road.ts';
import type { ActionTarget, FollowerKind, GameEvent, Journey, LossCause } from '../sim/types.ts';
import type { ScreenSound } from '../sound/score.ts';
import { CHANNELS, VOLUME, type Channel, type SoundSettings } from '../sound/settings.ts';
import type { MenuCommand } from './controls.ts';

declare const __VERSION__: string; // set in vite.config.ts

const $ = <T extends HTMLElement>(selector: string): T => document.querySelector<T>(selector)!;

const LOSSES: Array<[LossCause, string]> = [
  ['hired', 'Hiring'], ['built', 'Barricades'], ['stoked', 'Stoking'], ['moves', 'Your Moves'],
  ['struck', 'Blows taken'], ['dark', 'Walking in the dark'], ['rain', 'The Rain'], ['falls', 'Falls'], ['stolen', 'Stolen by Shades'],
];
const FOLLOWER: Record<FollowerKind, string> = { guard: 'Guard', slinger: 'Slinger', lamplighter: 'Lamplighter' };
const GROUND = { high: 'High ground', level: 'level ground', hollow: 'a Hollow' };
const ROAD_HEIGHT = 60; // Roads up to this high are drawn on the same scale, so that they can be compared
/** Where a Camp would be, or is. */
const campSite = (j: Journey): string => (isSheltered(j.road, j.cart.x) ? 'under a Shelter' : `on ${GROUND[groundAt(j.road, j.cart.x)]}`);

/** Text only where the scene itself cannot say it. */
export class Hud {
  private readonly load = $('#load');
  private readonly loadValue = $('#load b');
  private readonly torch = $('#torch');
  private readonly phase = $('#phase');
  private readonly road = $<HTMLCanvasElement>('#road');
  private readonly rain = $('#rain');
  private readonly message = $('#message');
  private readonly prompt = $('#prompt');
  private readonly act = $('#act');
  private readonly actLabel = $('#act em');
  private readonly switches = [...document.querySelectorAll<HTMLButtonElement>('#hud [data-channel]')];
  private messageTime = 0;
  private roadTime = 0;

  /** The buttons beside the one for pause turn the sounds and the Music on and off. */
  onSwitch(flip: (channel: Channel) => void): void {
    for (const button of this.switches) button.onclick = () => {
      button.blur(); // or Space, which acts, would press it again
      flip(button.dataset.channel as Channel);
    };
  }

  showSwitches(settings: SoundSettings): void {
    for (const button of this.switches) button.setAttribute('aria-pressed', String(settings[button.dataset.channel as Channel].on));
  }

  say(text: string, seconds = 3): void {
    this.message.textContent = text;
    this.message.classList.add('on');
    this.messageTime = seconds;
  }

  react(j: Journey, events: GameEvent[]): void {
    for (const e of events) {
      if (e.type === 'nightfall') this.say(`Night falls on ${GROUND[groundAt(j.road, j.cart.x)]}`);
      if (e.type === 'dawn') this.say(`Day ${e.day}`);
      if (e.type === 'camp') this.say(e.made ? `Camp ${campSite(j)}` : 'The Cart moves on');
      if (e.type === 'fall') this.say('Your Torch is out');
      if (e.type === 'lurkerWakes' && j.clock > 1) this.say('Something was waiting', 1.6);
      if (e.type === 'refused') this.say({ load: 'Not enough Fire', torch: 'Your Torch is too low', target: 'No Shade ahead' }[e.reason], 1.2);
    }
  }

  update(j: Journey, forecast: Forecast, dt: number): void {
    const load = Math.max(1, deliveredFire(j));
    setText(this.loadValue, String(j.load > 0 ? load : 0));
    this.load.classList.toggle('low', j.load < LOW_LOAD);
    while (this.torch.childElementCount < torchSize(j)) this.torch.append(document.createElement('i'));
    while (this.torch.childElementCount > torchSize(j)) this.torch.lastElementChild!.remove();
    [...this.torch.children].forEach((flame, i) => {
      const full = `${Math.round(Math.min(1, Math.max(0, j.bearer.torch - i)) * 10) * 10}%`;
      const style = (flame as HTMLElement).style;
      if (style.getPropertyValue('--full') !== full) style.setProperty('--full', full);
    });
    this.torch.classList.toggle('burning', j.bearer.fallen <= 0 && !inLight(j, j.bearer.x));

    this.rain.classList.toggle('on', j.outcome === 'travelling' && justWarned(j));
    this.messageTime -= dt;
    if (this.messageTime <= 0) this.message.classList.remove('on');
    this.showAction(j);

    this.roadTime -= dt;
    if (this.roadTime > 0) return;
    this.roadTime = 0.2;
    const night = j.phase === 'night';
    setText(this.phase, night ? `Night ${j.day}` : `Day ${j.day}${forecast.nights ? `, ${forecast.nights} Night${forecast.nights > 1 ? 's' : ''} to go` : ', last stretch'}`);
    this.phase.classList.toggle('night', night);
    this.drawRoad(j, forecast);
  }

  private showAction(j: Journey): void {
    const t = j.outcome === 'travelling' ? j.target : null, poor = !!t && t.cost > 0 && !canSpend(j, t.cost);
    const working = j.work.target && !j.work.spent, done = working ? Math.min(100, (j.work.time / j.work.target!.time) * 100) : 0;
    const label = t ? actionLabel(j, t) : null;
    for (const el of [this.prompt, this.act]) {
      el.classList.toggle('poor', poor);
      el.style.setProperty('--done', `${done}%`);
    }
    this.act.classList.toggle('idle', !t);
    setText(this.actLabel, label ? label.short : 'Act');
    const html = label ? label.long : '';
    if (this.prompt.dataset.html !== html) { this.prompt.dataset.html = html; this.prompt.innerHTML = html; }
  }

  /** The whole Road at a glance: hills, the Cart, the Bearer and where night will fall. */
  private drawRoad(j: Journey, forecast: Forecast): void {
    const dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(this.road.clientWidth * dpr), h = Math.round(this.road.clientHeight * dpr);
    if (!w || !h) return;
    if (this.road.width !== w || this.road.height !== h) { this.road.width = w; this.road.height = h; }
    const c = this.road.getContext('2d')!, base = h - 5 * dpr;
    const px = (x: number): number => 6 * dpr + (Math.min(Math.max(x, 0), j.road.length) / j.road.length) * (w - 12 * dpr);
    const tallest = Math.max(ROAD_HEIGHT, ...j.road.points.map(([, height]) => height)); // a higher Road is drawn on a smaller scale, to fit
    const py = (x: number): number => base - (heightAt(j.road, x) / tallest) * (h - 16 * dpr); // the rest is for the Cart, when it is at the top
    c.clearRect(0, 0, w, h);
    const line = (from: number, to: number, colour: string): void => {
      c.strokeStyle = colour;
      c.lineWidth = 1.6 * dpr;
      c.beginPath();
      for (let x = from; x < to; x += 20) c.lineTo(px(x), py(x));
      c.lineTo(px(to), py(to));
      c.stroke();
    };
    line(0, j.road.length, 'rgb(233 223 202 / .42)');
    line(0, j.cart.x, '#f39a2c');
    if (forecast.duskX !== null && isTravelling(j)) {
      c.fillStyle = '#9fb0ff';
      c.beginPath(); c.arc(px(forecast.duskX), py(forecast.duskX) - 6 * dpr, 3 * dpr, 0, 7); c.fill();
    }
    c.fillStyle = '#f3e6cf';
    c.fillRect(px(j.bearer.x) - dpr, py(j.bearer.x) - 9 * dpr, 2 * dpr, 8 * dpr);
    c.fillStyle = c.strokeStyle = '#f39a2c'; // the Cart: a wheel with a fire in it
    c.lineWidth = 1.8 * dpr;
    c.beginPath(); c.arc(px(j.cart.x), py(j.cart.x) - 4 * dpr, 6 * dpr, 0, 7); c.stroke();
    c.beginPath(); c.arc(px(j.cart.x), py(j.cart.x) - 4 * dpr, 2.6 * dpr, 0, 7); c.fill();
    c.fillStyle = 'rgb(243 230 207 / .8)';
    c.fillRect(w - 9 * dpr, py(j.road.length) - 8 * dpr, 6 * dpr, 8 * dpr);
    // time left in this Day or Night
    const k = j.clock / (j.phase === 'day' ? CFG.DAY : CFG.NIGHT);
    c.fillStyle = 'rgb(255 255 255 / .18)'; c.fillRect(0, h - 2 * dpr, w, 2 * dpr);
    c.fillStyle = j.phase === 'day' ? '#f3e6cf' : '#9fb0ff'; c.fillRect(0, h - 2 * dpr, w * k, 2 * dpr);
  }
}

function actionLabel(j: Journey, t: ActionTarget): { short: string; long: string } {
  const cost = t.cost ? `${t.cost} Fire` : '', key = '<kbd>Space</kbd>';
  switch (t.kind) {
    case 'hire': return { short: `Hire\n${FOLLOWER[t.follower!]}\n${cost}`, long: `${key} Hire a ${FOLLOWER[t.follower!]}, ${cost}` };
    case 'chop': return { short: `Hold:\nChop\n+${CFG.WOOD_FIRE} Fire`, long: `Hold ${key} Chop wood, +${CFG.WOOD_FIRE} Fire` };
    case 'build': return { short: `Hold:\nBuild\n${cost}`, long: `Hold ${key} Build a barricade, ${cost}` };
    case 'repair': return { short: `Hold:\nRepair\n${cost}`, long: `Hold ${key} Repair the barricade, ${cost}` };
    case 'cart': {
      if (j.cart.camped) return { short: 'Hold:\nbreak\nCamp', long: `Hold ${key} Break Camp` };
      return { short: `Stoke ${t.cost}\nHold:\n${isSheltered(j.road, j.cart.x) ? 'Shelter' : 'Camp'}`, long: `Tap ${key} Stoke, ${cost} / Hold: Camp ${campSite(j)}` };
    }
  }
}

function setText(el: HTMLElement, text: string): void { if (el.textContent !== text) el.textContent = text; }

/** The button for the full screen, on every screen and during a Journey. It stays hidden where the browser does not allow it, as on an iPhone. */
export function offerFullScreen(): void {
  const button = $<HTMLButtonElement>('#full');
  if (!document.fullscreenEnabled) return;
  const show = (): void => button.setAttribute('aria-pressed', String(!!document.fullscreenElement));
  button.onmousedown = (e) => e.preventDefault(); // the chosen button of a screen stays chosen
  button.onclick = () => {
    button.blur(); // or Space, which acts, would press it again
    const turned = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    turned.catch(() => {}); // refused: everything stays as it was
  };
  document.addEventListener('fullscreenchange', show); // the player can leave it without this button too
  show();
  button.hidden = false;
}

// ---------------------------------------------------------------- screens

/** What a button does. It is heard as a press, unless it says otherwise. */
type Run = () => ScreenSound | void;
type Action = [label: string, run: Run];

/** What the player can do on the Campaign screen. */
export interface CampaignActions {
  go: (id: VillageId) => void;
  buy: (id: ImprovementId) => boolean; // whether it was bought
  choose: (kind: FollowerKind) => void;
  erase: () => void;
}

const CHANNEL: Record<Channel, string> = { sounds: 'Sounds', music: 'Music' };

/** What the player can decide about sounds and Music. */
export interface SoundControl {
  readonly settings: SoundSettings;
  change: (channel: Channel, to: Partial<SoundSettings[Channel]>) => void;
}

export class Screens {
  private readonly root = $('#screen');
  private readonly control: SoundControl;
  private readonly answer: (sound: ScreenSound) => void;
  private onBack: (() => void) | null = null;
  previews: Partial<Previews> = {}; // what the Improvements look like, once the Scene can draw them
  tuning = false; // whether the player is choosing how loud everything is: the Music has to be heard meanwhile

  /** `answer` has what the player does on a screen heard. Keyboard, gamepad and touch all end up in the same few places here, so they sound the same. */
  constructor(control: SoundControl, answer: (sound: ScreenSound) => void) {
    this.control = control;
    this.answer = answer;
    let tabbed = false; // Tab moves between buttons too, but the browser does it
    addEventListener('keydown', (e) => { tabbed = e.code === 'Tab'; }, { capture: true });
    this.root.addEventListener('focusin', () => { if (tabbed) this.answer('menuMove'); tabbed = false; });
  }

  get open(): boolean { return this.root.classList.contains('on'); }
  hide(): void { this.root.classList.remove('on'); this.root.replaceChildren(); this.onBack = null; this.tuning = false; }

  /** What keyboard and gamepad do here; a mouse or a finger goes straight to the buttons. */
  steer(command: MenuCommand): void {
    if (!this.open) return;
    if (command === 'back') { if (this.onBack) { this.onBack(); this.answer('menuBack'); } return; }
    const stops = [...this.root.querySelectorAll<HTMLButtonElement | HTMLInputElement>('button:enabled, input')];
    const at = stops.indexOf(document.activeElement as HTMLButtonElement), here = stops[at], forward = command === 'right' || command === 'down';
    this.root.classList.add('steered');
    if (here && command === 'press') { here.click(); return; }
    if (here instanceof HTMLInputElement && (command === 'left' || command === 'right')) { // a slider
      if (forward) here.stepUp(); else here.stepDown();
      here.dispatchEvent(new Event('input'));
      return;
    }
    const to = at < 0 ? 0 : Math.min(stops.length - 1, Math.max(0, at + (forward ? 1 : -1)));
    if (to === at || !stops[to]) return; // already at the end
    stops[to].focus();
    this.answer('menuMove');
  }

  private show(html: string, actions: Action[], onBack: (() => void) | null = null): void {
    this.root.innerHTML = `<div>${html}<div class="actions"></div></div>`;
    const bar = this.root.querySelector('.actions')!;
    for (const [label, run] of actions) this.addButton(bar, label, run);
    this.onBack = onBack;
    this.tuning = false;
    this.root.classList.add('on');
    bar.querySelector('button')?.focus({ preventScroll: true });
  }

  private addButton(to: Element, html: string, run: Run): HTMLButtonElement {
    const button = document.createElement('button');
    button.innerHTML = html;
    button.onclick = () => this.answer(run() ?? 'menuPress');
    to.append(button);
    return button;
  }

  /** After the first button of this screen, the ones the player needs less often. */
  private addMore(actions: Action[]): void {
    const more = document.createElement('div');
    more.className = 'more';
    for (const [label, run] of actions) this.addButton(more, label, run);
    this.root.querySelector('.actions')!.after(more);
  }

  /** The sounds and the Music, each with a switch and a volume. A volume that is changed is heard at once, so moving it turns its channel on. */
  sound(back: () => void): void {
    this.show('<h1>Sound</h1><div class="channels"></div>', [['Back', back]], back);
    this.tuning = true;
    const rows = this.root.querySelector('.channels')!, { least, most, step } = VOLUME;
    for (const channel of CHANNELS) {
      const { settings, change } = this.control, slider = document.createElement('input'), value = document.createElement('output');
      const button = this.addButton(rows, '', () => { change(channel, { on: !settings[channel].on }); show(); });
      const show = (): void => {
        const { on, volume } = settings[channel];
        button.textContent = `${CHANNEL[channel]}: ${on ? 'on' : 'off'}`;
        value.textContent = `${Math.round(volume * 100)}%`;
        slider.value = String(volume);
        slider.classList.toggle('off', !on);
      };
      Object.assign(slider, { type: 'range', min: String(least), max: String(most), step: String(step) });
      slider.setAttribute('aria-label', `${CHANNEL[channel]} volume`);
      slider.oninput = () => {
        change(channel, { on: true, volume: Number(slider.value) });
        show();
        if (channel === 'sounds') this.answer('menuMove'); // to be heard at its new volume; the Music is there already
      };
      rows.append(slider, value);
      show();
    }
  }

  /** The harmless answer comes first, and is also what going back means. */
  confirm(question: string, consequence: string, no: Action, yes: Action): void {
    this.show(`<h1>${question}</h1><p>${consequence}</p>`, [no, yes], no[1]);
  }

  /** Between Journeys: the Villages, what they hold, where to go next, with whom, and what the Fire can buy. */
  campaign(c: Campaign, refused: boolean, on: CampaignActions, pressed?: ImprovementId | FollowerKind): void {
    const villages = villagesOf(c), last = villages.at(-1)!, scrolled = this.root.scrollTop;
    const line = last.lit ? `The Road beyond ${last.name} is still dark.` : 'Choose the Village to bring the Fire to.';
    this.show(`<h1>The Campaign</h1>${refused ? '<p class="warning">This browser refuses to save: your progress will not be kept.</p>' : ''}
      <p>${line}</p><div class="villages"></div><div class="companions" role="group" aria-label="Companion"></div><section class="shop"><h2>Spend your Fire</h2><p>${purseLine(c)}</p><div class="improvements"></div></section>`,
      villages.some((v) => v.lit) || c.improvements.length ? [['Erase the Campaign', on.erase]] : []);
    this.root.querySelector('.actions')!.classList.add('quiet');
    const row = this.root.querySelector('.villages')!;
    villages.forEach((v, i) => {
      const button = this.addButton(row, `<strong>${v.name}</strong><span>${villageLine(v, villages[i - 1])}</span>`, () => on.go(v.id));
      button.classList.toggle('lit', v.lit);
      button.disabled = !v.open;
    });
    const choices = companionsOf(c), company = this.root.querySelector<HTMLElement>('.companions')!;
    company.hidden = !choices.length;
    company.innerHTML = '<span>Your Companion:</span>';
    for (const { kind, chosen } of choices) {
      const button = this.addButton(company, FOLLOWER[kind], () => on.choose(kind));
      button.setAttribute('aria-pressed', String(chosen));
      if (kind === pressed) button.dataset.pressed = '';
    }
    const shop = this.root.querySelector('.improvements')!;
    for (const offer of improvementsOf(c)) {
      const button = this.addButton(shop, `<strong>${offer.name}</strong><span>${offer.effect}</span><em>${priceLine(offer, fireToSpend(c))}</em>`, () => (offer.owned ? 'menuPress' : on.buy(offer.id) ? 'menuBuy' : 'menuRefused'));
      const preview = this.previews[offer.id];
      if (preview) button.prepend(preview);
      button.classList.toggle('owned', offer.owned);
      button.ariaDisabled = String(!offer.owned && !offer.buyable); // it can still be pressed, to hear that there is not enough Fire
      if (offer.id === pressed) button.dataset.pressed = '';
    }
    // The furthest Village; after a purchase or a choice it stays there, so that a second press does nothing.
    const start = this.root.querySelector<HTMLButtonElement>('[data-pressed]') ?? [...row.querySelectorAll<HTMLButtonElement>('button:enabled')].at(-1);
    start?.focus({ preventScroll: true });
    if (pressed) this.root.scrollTop = scrolled; // what was pressed stays where it was
  }

  title(touch: boolean, begin: () => void, sound: () => void): void {
    this.show(`<h1>I Hate You</h1><p>Bring the Fire to the Village. Whatever you spend never arrives.</p>${touch ? '' : keys()}`, [['Begin', begin]]);
    this.addMore([['Sound', sound]]);
  }

  /** In place of the title, when the game was closed during a Journey. */
  interrupted(j: Journey, resume: () => void, leave: () => void, sound: () => void): void {
    this.show(`<h1>I Hate You</h1><p>Your Journey to ${j.village.name} is not over. It goes on from the ${j.day === 1 ? 'start' : `dawn of Day ${j.day}`}.</p>`,
      [['Continue', resume]]);
    this.addMore([['Sound', sound], ['The Campaign', leave]]);
  }

  pause(touch: boolean, on: { resume: () => void; sound: () => void; restart: () => void; leave: () => void }): void {
    this.show('<h1>Paused</h1>', [['Resume', on.resume]], on.resume);
    this.addMore([['Sound', on.sound], ['Start over', on.restart], ['Leave', on.leave]]);
    if (!touch) this.root.firstElementChild!.insertAdjacentHTML('beforeend', keys());
    this.root.firstElementChild!.insertAdjacentHTML('beforeend', `<p class="dim version">${__VERSION__}</p>`);
  }

  end(j: Journey, again: () => void, campaign: () => void): void {
    const won = j.outcome === 'arrived';
    const rows = LOSSES.filter(([cause]) => j.losses[cause] >= 0.5).map(([cause, label]) => `<dt>${label}</dt><dd>${Math.round(j.losses[cause])}</dd>`).join('');
    const nights = j.day - 1;
    const line = won
      ? `You delivered ${deliveredFire(j)} Fire after ${nights} Night${nights === 1 ? '' : 's'}.`
      : `The Fire went out on ${j.phase === 'day' ? 'Day' : 'Night'} ${j.day}, ${Math.round((100 * j.cart.x) / j.road.length)}% of the way.`;
    this.show(`<h1>${won ? `${j.village.name} is lit` : 'Darkness'}</h1><p>${line}</p><p class="dim">You gathered ${Math.round(j.gathered)} Fire. This is where the rest went:</p><dl>${rows}</dl>`,
      won ? [['Continue', campaign]] : [['Try again', again], ['The Campaign', campaign]]);
  }
}

function villageLine(v: Destination, before: Destination | undefined): string {
  if (v.lit) return `Lit. Best: ${v.best} Fire`;
  if (v.open) return 'Waiting in the dark';
  return `Closed until ${before?.name} is lit`;
}

/** What there is to spend, or where it comes from as long as there is none. */
function purseLine(c: Campaign): string {
  if (improvementsOf(c).every((o) => o.owned)) return 'Every Improvement on sale is yours.';
  if (!villagesOf(c).some((v) => v.lit)) return 'The Fire you bring to a Village buys Improvements here, yours for good.';
  return `<b class="purse">${fireToSpend(c)}</b> Fire to spend. An Improvement is yours for good.`;
}

function priceLine(o: Offer, fire: number): string {
  if (o.owned) return 'Yours';
  return o.buyable ? `Buy for ${o.price} Fire` : `${o.price} Fire${fire > 0 ? ` <small>${o.price - fire} short</small>` : ''}`;
}

const keys = (): string => `<div class="keys">${[
  ['A D', 'Walk'], ['J', 'Strike'], ['K', 'Burst'], ['L', 'Throw'], ['Space', 'Act on the nearest thing'],
].map(([k, what]) => `<kbd>${k}</kbd><span>${what}</span>`).join('')}</div><p class="dim">Arrows with Z X C, or a gamepad, work too.</p>`;
