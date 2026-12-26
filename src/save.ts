import { createCampaign, VILLAGE_IDS, type Campaign } from './sim/campaign.ts';
import { availableKinds } from './sim/followers.ts';
import { IMPROVEMENT_IDS } from './sim/improvements.ts';

const KEY = 'i-hate-you.campaign';

/** The part of the browser's storage that the game uses. */
export type Shelf = Pick<Storage, 'getItem' | 'setItem'>;

/** Keeps the Campaign in the browser. Whatever goes wrong, the game goes on. */
export class CampaignSave {
  refused = false; // the last attempt to save failed
  private readonly shelf: () => Shelf;

  /** Asks for the storage every time, because some browsers fail as soon as it is touched. */
  constructor(shelf: () => Shelf) { this.shelf = shelf; }

  load(): Campaign {
    let text: string | null = null;
    try { text = this.shelf().getItem(KEY); } catch { /* the attempt to write below finds out */ }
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
    try { this.shelf().setItem(KEY, text); this.refused = false; } catch { this.refused = true; }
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
