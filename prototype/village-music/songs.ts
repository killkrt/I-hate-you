import type { VillageId } from '../../src/sim/campaign.ts';
import type { SongName } from '../../src/sound/matter.ts';

// PROTOTYPE. The Songs of the game, with what to listen for in each.

export interface Choice { name: string; place: string; village: VillageId; song: SongName; says: string }

export const CHOICES: readonly Choice[] = [
  { name: 'Steady pulse', place: 'Ashford', village: 'ashford', song: 'pulse', says: '114 bpm, D minor. One heavy mass of saws that throbs and gives way to every kick, over gravel and wood. The first Song the game had.' },
  { name: 'Embers', place: 'Hollowmere', village: 'hollowmere', song: 'embers', says: '92 bpm, C minor, no major chords. A dull harmonium that breathes, low felt keys, a growling bass. Skin drums and crackling wood.' },
  { name: 'Dead beacon', place: 'Cairnwick', village: 'cairnwick', song: 'beacon', says: '128 bpm, B phrygian. Bowed iron, a straight kick, and two hard low lines of seven steps against five.' },
];
