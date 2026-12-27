// What the player decides about what is heard: the sounds of the game and the Music, each on its own.

export const CHANNELS = ['sounds', 'music'] as const;
export type Channel = (typeof CHANNELS)[number];
export type SoundSettings = Record<Channel, { on: boolean; volume: number }>;

/** From the quietest a channel can be set to, up to 1, which is as the author mixed it. Silence is for the switch. */
export const VOLUME = { least: 0.1, most: 1, step: 0.1 };

/** Until the player decides otherwise. The author wanted the sounds at half, under the Music. */
export const usualSettings = (): SoundSettings => ({ sounds: { on: true, volume: 0.5 }, music: { on: true, volume: 1 } });
