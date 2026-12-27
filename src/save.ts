import { createCampaign, VILLAGE_IDS, villageIdOf, type Campaign, type VillageId } from './sim/campaign.ts';
import { CFG, DT } from './sim/config.ts';
import { availableKinds } from './sim/followers.ts';
import { IMPROVEMENT_IDS } from './sim/improvements.ts';
import { createJourney } from './sim/journey.ts';
import type { Journey } from './sim/types.ts';
import { VILLAGES } from './sim/villages.ts';
import { CHANNELS, usualSettings, VOLUME, type SoundSettings } from './sound/settings.ts';

const CAMPAIGN_KEY = 'i-hate-you.campaign';
const JOURNEY_KEY = 'i-hate-you.journey';
const SOUND_KEY = 'i-hate-you.sound';

/** The part of the browser's storage that the game uses. */
export type Shelf = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Keeps the Campaign in the browser. Whatever goes wrong, the game goes on. */
export class CampaignSave {
  refused = false; // the last attempt to save failed
  private readonly shelf: () => Shelf;

  /** Asks for the storage every time, because some browsers fail as soon as it is touched. */
  constructor(shelf: () => Shelf) { this.shelf = shelf; }

  load(): Campaign {
    let text: string | null = null;
    try { text = this.shelf().getItem(CAMPAIGN_KEY); } catch { /* the attempt to write below finds out */ }
    const campaign = restore(text);
    this.write(text ?? JSON.stringify(campaign)); // the same again, to know now whether saving works
    return campaign;
  }

  /** The Campaign as another tab may have left it, or the given one while saving does not work. */
  latest(campaign: Campaign): Campaign {
    if (this.refused) return campaign;
    const saved = this.load();
    return this.refused ? campaign : saved;
  }

  store(campaign: Campaign): void { this.write(JSON.stringify(campaign)); }

  private write(text: string): void {
    try { this.shelf().setItem(CAMPAIGN_KEY, text); this.refused = false; } catch { this.refused = true; }
  }
}

/** Keeps every result, Improvement and choice that makes sense and drops the rest. */
function restore(text: string | null): Campaign {
  const campaign = createCampaign();
  let saved: { best?: Record<string, unknown> | null; improvements?: unknown; companion?: unknown } | null = null;
  try { saved = JSON.parse(text ?? 'null'); } catch { /* damaged: start again */ }
  for (const id of VILLAGE_IDS) {
    const fire = saved?.best?.[id];
    if (typeof fire === 'number' && Number.isSafeInteger(fire) && fire >= 0) campaign.best[id] = fire;
  }
  const owned: unknown = saved?.improvements;
  if (Array.isArray(owned)) campaign.improvements = IMPROVEMENT_IDS.filter((id) => owned.includes(id));
  campaign.companion = availableKinds(campaign).find((kind) => kind === saved?.companion) ?? campaign.companion;
  return campaign;
}

/** Raise it when the rules in `src/sim/` change in a way that their numbers do not show. */
const RULES_VERSION = 1;
/** Everything a Journey depends on that can change from one version of the game to the next: the numbers, and how a Journey is made. */
const rules = (): string => JSON.stringify([RULES_VERSION, CFG, VILLAGE_IDS.map((id) => createJourney(1, VILLAGES[id], IMPROVEMENT_IDS)), DT]);

/**
 * Keeps the Journey in progress, apart from the Campaign, so that losing one never touches the other.
 * It is saved whole or not at all: a stamp in front tells whether the text or the rules have changed since.
 */
export class JourneySave {
  refused = false; // the last attempt to save failed
  private readonly shelf: () => Shelf;

  constructor(shelf: () => Shelf) { this.shelf = shelf; }

  /** The Journey to resume, if there is one that can still be trusted. */
  load(): Journey | null {
    let text: string | null = null;
    try { text = this.shelf().getItem(JOURNEY_KEY); } catch { /* nothing to resume */ }
    const body = text?.slice(text.indexOf(' ') + 1);
    if (!body || text !== stamped(body)) return null;
    const saved: Omit<Journey, 'village' | 'road'> & { village: VillageId } = JSON.parse(body);
    const village = VILLAGES[saved.village];
    return { ...saved, village, road: village.road };
  }

  /** Takes the place of what was saved before, which stays if the browser refuses. A Journey that has ended leaves nothing to resume. */
  store(j: Journey): void {
    if (j.outcome !== 'travelling') { this.clear(); return; }
    // The Village and its Road never change during a Journey: the name is enough.
    const body = JSON.stringify({ ...j, village: villageIdOf(j.village), road: undefined });
    try { this.shelf().setItem(JOURNEY_KEY, stamped(body)); this.refused = false; } catch { this.refused = true; }
  }

  clear(): void {
    try { this.shelf().removeItem(JOURNEY_KEY); } catch { /* then nothing was saved either */ }
  }
}

/** Keeps what the player decided about sounds and Music, apart from the Campaign and the Journey, so that erasing them never changes it. */
export class SoundSave {
  private readonly shelf: () => Shelf;

  constructor(shelf: () => Shelf) { this.shelf = shelf; }

  /** What makes no sense is as usual: on, at full volume. */
  load(): SoundSettings {
    const settings = usualSettings();
    let saved: Partial<Record<string, { on?: unknown; volume?: unknown } | null>> | null = null;
    try {
      const text = this.shelf().getItem(SOUND_KEY);
      if (text === 'off') for (const channel of CHANNELS) settings[channel].on = false; // from before there was a Music: it meant silence
      else saved = JSON.parse(text ?? 'null');
    } catch { /* damaged, or refused */ }
    for (const channel of CHANNELS) {
      const { on, volume } = saved?.[channel] ?? {};
      if (typeof on === 'boolean') settings[channel].on = on;
      if (typeof volume === 'number' && volume >= VOLUME.least && volume <= VOLUME.most) settings[channel].volume = volume;
    }
    return settings;
  }

  store(settings: SoundSettings): void {
    try { this.shelf().setItem(SOUND_KEY, JSON.stringify(settings)); } catch { /* it holds until the page is closed */ }
  }
}

const stamped = (body: string): string => `${hash(rules() + body)} ${body}`;

/** FNV-1a, 32 bits: enough to notice an accident, not meant to stop anyone. */
function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16);
}
