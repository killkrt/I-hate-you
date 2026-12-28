import { loadPictures } from './render/art.ts';
import { takePreviews } from './render/previews.ts';
import { Scene } from './render/scene.ts';
import { CampaignSave, JourneySave, SoundSave } from './save.ts';
import { buy, chooseCompanion, createCampaign, recordJourney, VILLAGE_IDS, villageIdOf, type VillageId } from './sim/campaign.ts';
import { forecast, type Forecast } from './sim/cart.ts';
import { DT } from './sim/config.ts';
import { FOLLOWER_KINDS } from './sim/followers.ts';
import { IMPROVEMENT_IDS, type ImprovementId } from './sim/improvements.ts';
import { createJourney, step } from './sim/journey.ts';
import { NO_INPUT, type FollowerKind, type GameEvent, type Input, type Journey } from './sim/types.ts';
import { VILLAGES } from './sim/villages.ts';
import { Speakers } from './sound/instruments.ts';
import { Score, silence, type ScreenSound } from './sound/score.ts';
import { CHANNELS, type Channel, type SoundSettings } from './sound/settings.ts';
import { Controls } from './ui/controls.ts';
import { Hud, offerFullScreen, Screens } from './ui/hud.ts';

if (import.meta.env.DEV && new URLSearchParams(location.hash.slice(1)).has('sound')) {
  // Development only: #sound opens the sound test page in place of the game, which never starts
  (await import('../tools/sound/page.ts')).openSoundTest();
  await new Promise(() => {});
}

const canvas = document.querySelector<HTMLCanvasElement>('#view')!;
const hudLayer = document.querySelector<HTMLElement>('#hud')!;
const touchLayer = document.querySelector<HTMLElement>('#touch')!;

let touch = matchMedia('(pointer: coarse)').matches;
const save = new CampaignSave(() => localStorage);
let campaign = save.load();
const journeySave = new JourneySave(() => localStorage);
const interrupted = journeySave.load(); // the Journey in progress when the page was closed
let village: VillageId = interrupted ? villageIdOf(interrupted.village) : 'ashford'; // where the Journey goes
let journey: Journey = interrupted ?? createJourney(newSeed(), VILLAGES[village]);
let ahead: Forecast = forecast(journey);
let mode: 'title' | 'campaign' | 'playing' | 'paused' | 'ending' | 'over' = 'title';
const ENDING = { arrived: 4.5, lost: 2 }; // seconds an ending is played out before its screen
let endingTime = 0;
let player: ((j: Journey) => Input) | null = null; // a scripted player, during development only
let trial: ImprovementId[] | null = null; // Improvements to try without buying them, during development only
let trialCompanion: FollowerKind | undefined; // the Companion of such a trial
let trialRain: number | null = null; // the second at which it rains, in place of the Rains of the Journey, during development only
let speed = 1;

const score = new Score(), speakers = new Speakers(), soundSave = new SoundSave(() => localStorage), soundSettings = soundSave.load();
const answers: ScreenSound[] = []; // what the player just did on a screen, to be heard with the next frame
const controls = new Controls(touchLayer), hud = new Hud(), screens = new Screens({
  settings: soundSettings,
  change: changeSound,
}, (sound) => answers.push(sound));
hud.onSwitch((channel) => changeSound(channel, { on: !soundSettings[channel].on }));
heedSound();
offerFullScreen();
const scene = await start();

async function start(): Promise<Scene> {
  const screen = document.querySelector('#screen')!;
  screen.textContent = 'Loading';
  screen.classList.add('on');
  try {
    const small = Math.min(window.screen.width, window.screen.height) * Math.min(devicePixelRatio || 1, 2) < 900;
    const [pictures] = await Promise.all([loadPictures(small), loadFont()]);
    const made = new Scene(canvas, pictures, journey, touch);
    screens.previews = takePreviews(made);
    made.reset(journey);
    return made;
  } catch (error) {
    screen.textContent = error instanceof Error ? error.message : String(error);
    throw error;
  }
}
/** The numbers in the scene are painted once, so their font has to be there before the Scene is made. */
async function loadFont(): Promise<void> {
  try { await document.fonts.load(`700 1em ${getComputedStyle(document.body).fontFamily}`, '0123456789'); } catch { /* the device's own serif will do */ }
}
function changeSound(channel: Channel, to: Partial<SoundSettings[Channel]>): void {
  Object.assign(soundSettings[channel], to);
  soundSave.store(soundSettings);
  heedSound();
}
/** Has everything follow what the player decided about sounds and Music. */
function heedSound(): void {
  for (const channel of CHANNELS) score.on[channel] = soundSettings[channel].on;
  if (!score.on.sounds) speakers.cut();
  speakers.want(score.on.sounds || score.on.music);
  speakers.mix({ sounds: soundSettings.sounds.volume, music: soundSettings.music.volume });
  hud.showSwitches(soundSettings);
}
const isPlaying = (): boolean => mode === 'playing';
function newSeed(): number { return (Math.random() * 2 ** 31) | 0; }

function begin(seed = newSeed()): void {
  campaign = save.latest(campaign); // another tab may have bought something
  const next = createJourney(seed, VILLAGES[village], trial ?? campaign.improvements, trialCompanion ?? campaign.companion);
  if (trialRain !== null) next.rains = [trialRain];
  enter(next);
  journeySave.clear(); // if the new one cannot be saved, the one before must not come back
  keepJourney();
}
function keepJourney(): void {
  journeySave.store(journey);
  if (journeySave.refused && !save.refused) hud.say('This browser refuses to save your Journey', 5); // otherwise the Campaign screen has said it
}
function enter(j: Journey): void {
  journey = j;
  ahead = forecast(journey);
  scene.reset(journey);
  controls.release();
  screens.hide();
  mode = 'playing';
  showControls();
}
/** The first screen. A Journey that was interrupted comes first; going to the Campaign instead gives it up. */
function showTitle(): void {
  if (!interrupted) { screens.title(touch, () => showCampaign(), () => screens.sound(showTitle)); return; }
  screens.interrupted(interrupted, () => {
    const saved = journeySave.load(); // another tab may have ended it, or gone further
    if (!saved) { showCampaign(); return; }
    village = villageIdOf(saved.village);
    enter(saved);
    hud.react(journey, journey.events); // says which Day it is, as at any dawn
  }, () => askToLeave(showTitle), () => screens.sound(showTitle));
}
/** `pressed` is what was just bought or chosen there. */
function showCampaign(pressed?: ImprovementId | FollowerKind): void {
  mode = 'campaign';
  controls.release();
  screens.campaign(campaign, save.refused, { go: (id) => { village = id; begin(); }, buy: purchase, choose, erase: askToErase }, pressed);
  showControls();
}
function purchase(id: ImprovementId): boolean {
  campaign = save.latest(campaign);
  const bought = buy(campaign, id);
  if (bought) save.store(campaign);
  showCampaign(id);
  return bought;
}
function choose(kind: FollowerKind): void {
  campaign = save.latest(campaign);
  if (chooseCompanion(campaign, kind)) save.store(campaign);
  showCampaign(kind);
}
function askToErase(): void {
  screens.confirm('Erase the Campaign?', 'Every result and Improvement will be lost, and only Ashford will be open.', ['Keep it', () => showCampaign()], ['Erase', () => {
    campaign = createCampaign();
    save.store(campaign);
    showCampaign();
  }]);
}
function askToLeave(stay: () => void): void {
  screens.confirm('Leave the Journey?', 'It will be given up, and its Fire with it.', ['Stay', stay], ['Leave', () => {
    journeySave.clear();
    showCampaign();
  }]);
}
function showControls(): void {
  document.body.classList.toggle('touch', touch);
  hudLayer.hidden = mode === 'title' || mode === 'campaign' || mode === 'over';
  touchLayer.hidden = !touch || mode !== 'playing';
}
function pause(): void {
  if (mode !== 'playing') return;
  mode = 'paused';
  controls.release();
  showPause();
  showControls();
}
function showPause(): void { screens.pause(touch, { resume, sound: () => screens.sound(showPause), restart: () => begin(), leave: () => askToLeave(showPause) }); }
function resume(): void {
  if (mode !== 'paused') return;
  screens.hide();
  controls.release();
  mode = 'playing';
  showControls();
}

controls.onPause = () => (screens.open ? screens.steer('back') : pause());
controls.onMenu = (command) => { speakers.start(); screens.steer(command); }; // a gamepad's press comes this way only
controls.onTouch = () => {
  if (touch) return;
  touch = true;
  scene.setTouch(true);
  showControls();
};
document.querySelector<HTMLElement>('#pause')!.onclick = pause;
// Browsers allow sound only after a press: the first one starts it, on the title screen or on the one that offers to resume a Journey.
for (const type of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'] as const) addEventListener(type, () => speakers.start(), { capture: true });
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { speakers.wake(); return; }
  pause();
  listen(); // no frame is drawn while hidden, so the silence starts here
  speakers.rest();
});

function advance(input: Input): void {
  step(journey, input);
  scene.react(journey, journey.events);
  hud.react(journey, journey.events);
  listen(journey.events);
  if (journey.outcome !== 'travelling' || journey.events.some((e) => e.type === 'dawn')) keepJourney();
  if (journey.outcome !== 'travelling' && mode === 'playing') {
    mode = 'ending';
    if (journey.outcome === 'arrived') { // saved now, in case the page is closed before the next screen
      campaign = save.latest(campaign);
      recordJourney(campaign, village, journey);
      save.store(campaign);
    }
    endingTime = ENDING[journey.outcome];
    showControls();
  }
}

let journeyHeard = false; // whether the Journey was being heard the last time
/** Sound reads the Journey as drawing does, and never changes it. Screens, the pause included, have only its wind, a distant Music and what answers the player, and its own Music where the player chooses how loud it is; a hidden page is silent. */
function listen(events: readonly GameEvent[] = []): void {
  const { hidden } = document, playedOut = mode === 'playing' || mode === 'ending';
  if (hidden || (journeyHeard && !playedOut)) speakers.cut();
  journeyHeard = playedOut;
  const ended = mode === 'ending' && journey.outcome !== 'travelling' ? 1 - Math.max(0, endingTime) / ENDING[journey.outcome] : 0;
  const heard = hidden ? silence() : playedOut ? score.read(journey, events, scene.listener, ended) : score.onScreen(journey, screens.tuning ? scene.listener : undefined);
  const answered = answers.splice(0).flatMap((sound) => score.answer(sound)); // in a Journey too: the press that starts it is heard
  if (!hidden) heard.cues.push(...answered);
  speakers.play(heard);
}

let last = 0, owed = 0, forecastIn = 0;
function frame(now: number): void {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  const input = controls.read(); // also notices the gamepad's pause button
  if (mode === 'playing') {
    owed += elapsed * speed;
    while (owed >= DT) {
      owed -= DT;
      if (mode === 'playing') advance(player ? player(journey) : input);
    }
  } else if (mode === 'ending') {
    endingTime -= elapsed;
    if (endingTime <= 0) {
      mode = 'over';
      screens.end(journey, () => begin(), () => showCampaign());
      showControls();
    }
  }
  forecastIn -= elapsed;
  if (forecastIn <= 0) { forecastIn = 0.2; ahead = forecast(journey); }
  scene.draw(journey, ahead, mode === 'paused' ? 0 : elapsed);
  if (mode !== 'playing') listen(); // no step was made: an ending is still heard, and so are the screens
  hud.update(journey, ahead, elapsed);
  watchSpeed(elapsed);
}

// If the device cannot keep up, give up some sharpness rather than smoothness.
let slowTime = 0, watched = 0, frames = 0;
function watchSpeed(elapsed: number): void {
  if (mode !== 'playing' || document.hidden) return;
  watched += elapsed;
  frames++;
  if (watched < 1) return;
  slowTime = frames / watched < 48 ? slowTime + 1 : 0;
  watched = frames = 0;
  if (slowTime >= 3) { slowTime = 0; scene.save(); }
}

showTitle();
showControls();
requestAnimationFrame(frame);

if (import.meta.env.DEV) {
  // Development only: #village=hollowmere&seed=1&bot=skilled&skip=120&speed=4&rain=130&hurler=20&improvements=torch,companion&companion=slinger
  const options = new URLSearchParams(location.hash.slice(1));
  const chosen = VILLAGE_IDS.find((id) => id === options.get('village'));
  if (chosen) village = chosen;
  const { createBot, STYLES } = await import('../tools/bot.ts');
  if (options.has('bot')) player = createBot(STYLES[options.get('bot')!] ?? STYLES.skilled);
  if (options.has('improvements')) trial = IMPROVEMENT_IDS.filter((id) => options.get('improvements')!.split(',').includes(id));
  trialCompanion = FOLLOWER_KINDS.find((kind) => kind === options.get('companion'));
  speed = Number(options.get('speed') ?? 1);
  if (options.has('rain')) trialRain = Number(options.get('rain')) || 0;
  if (options.has('hurler')) { // a lone Shade of every Village, on every Night. Other rules, so what is saved now is dropped when the page is opened again
    for (const id of VILLAGE_IDS) for (let night = 1; night <= 20; night++) VILLAGES[id].loneShades.push({ kind: 'hurler', night, at: Number(options.get('hurler')) || 0 });
  }
  if (options.has('seed') || options.has('bot')) begin(Number(options.get('seed') ?? 1));
  else if (chosen) begin();
  for (let t = Number(options.get('skip') ?? 0); t > 0 && isPlaying(); t -= DT) advance(player ? player(journey) : NO_INPUT);
  if (options.has('skip')) scene.reset(journey);
  Object.assign(window, { game: { get journey() { return journey; }, get mode() { return mode; }, scene, speakers, begin } });
}
