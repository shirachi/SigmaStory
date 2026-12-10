type Voice = 'sine' | 'triangle' | 'sawtooth';

interface ZoneScore {
  root: number;
  stepMs: number;
  voice: Voice;
  melody: readonly (number | null)[];
  chords: readonly number[];
}

// Original phrases in semitones above each zone's tonic. A null note leaves a breath.
const scores: Record<string, ZoneScore> = {
  'training-meadow': { root: 69, stepMs: 260, voice: 'triangle',
    melody: [0, 3, 7, null, 5, 3, 2, null, 0, 3, 7, 12, 10, 7, 3, null], chords: [0, 5, 3, 0] },
  'havenbrook-town': { root: 65, stepMs: 305, voice: 'triangle',
    melody: [4, 7, 9, 7, 4, null, 2, 4, 5, 9, 12, null, 7, 5, 2, 0], chords: [0, 7, 5, 7] },
  'east-wilds': { root: 64, stepMs: 225, voice: 'triangle',
    melody: [0, 7, 5, 3, 0, null, 3, 5, 7, 10, 7, null, 5, 3, 2, 0], chords: [0, 3, 5, 7] },
  'whispering-woods': { root: 67, stepMs: 345, voice: 'sine',
    melody: [0, null, 2, 3, 7, null, 6, 3, 0, -2, null, 3, 1, null, -2, 0], chords: [0, -2, 3, -5] },
  'frostpeak-mountains': { root: 71, stepMs: 300, voice: 'sine',
    melody: [7, null, 14, 12, 11, 7, null, 9, 7, 4, 2, null, 4, 7, 2, null], chords: [0, -3, 5, -5] },
  'glacier-ridge': { root: 74, stepMs: 390, voice: 'sine',
    melody: [0, 12, null, 7, 3, null, 10, 15, 14, null, 10, 5, 7, 2, null, 0], chords: [0, -4, -2, -5] },
  'obsidian-cinderlands': { root: 55, stepMs: 215, voice: 'sawtooth',
    melody: [0, null, 0, 1, 7, 6, 3, 1, 0, -2, 3, null, 6, 7, -2, 0], chords: [0, 0, -2, -5] },
  'ignis-caldera': { root: 57, stepMs: 190, voice: 'sawtooth',
    melody: [0, 0, 7, 0, 1, 3, 6, 7, 12, 11, 8, 7, 6, 3, 1, null], chords: [0, 1, -4, -5] },
  'aethermoor-ruins': { root: 72, stepMs: 355, voice: 'sine',
    melody: [0, null, 7, 11, 14, null, 16, 14, 9, null, 7, 4, 6, null, 7, 0], chords: [0, 9, 4, 7] },
  'storm-sanctuary': { root: 65, stepMs: 208, voice: 'triangle',
    melody: [0, 7, 12, null, 6, 9, 13, null, 12, 9, 7, 4, 6, 7, 3, 0], chords: [0, -2, 4, 6] },
  'reed-ferry': { root: 62, stepMs: 310, voice: 'sine',
    melody: [0, 2, 4, null, 7, 9, 7, 4, 2, null, 4, 7, 4, 2, 0, null], chords: [0, 5, 7, 0] },
  'kingfisher-grove': { root: 67, stepMs: 235, voice: 'triangle',
    melody: [7, 9, 12, 9, 7, 4, 2, null, 4, 7, 4, 2, 0, 2, 7, null], chords: [0, 2, 5, 5] },
  'cloudstep-tea': { root: 69, stepMs: 325, voice: 'triangle',
    melody: [9, 7, 4, null, 2, 4, 7, null, 12, 9, 7, 4, 2, null, 0, 4], chords: [5, 0, 7, 0] },
  'vermilion-kilns': { root: 60, stepMs: 250, voice: 'triangle',
    melody: [0, 5, 7, null, 10, 7, 5, 3, 5, 7, 12, 10, 5, 3, 0, null], chords: [0, 3, 5, -2] },
  'nine-bells': { root: 76, stepMs: 400, voice: 'sine',
    melody: [0, null, -5, null, 2, 7, null, -3, 4, null, 9, null, 7, 2, -5, 0], chords: [0, -5, 4, 7] },
  'brineglass-reach': { root: 67, stepMs: 290, voice: 'sine',
    melody: [0, 4, 9, null, 7, 4, 2, 0, 5, 9, 14, null, 12, 9, 5, 7], chords: [0, 9, 5, 0] },
  'dusk-orrery': { root: 65, stepMs: 235, voice: 'triangle',
    melody: [0, 1, 7, null, 12, 8, 7, 3, 6, 3, 1, null, 0, 7, 15, 13], chords: [0, -4, 6, 1] },
  'xenon-expanse': { root: 59, stepMs: 238, voice: 'triangle',
    melody: [0, 6, 13, 11, 3, null, 8, 18, 17, 11, null, 6, 1, 8, 3, 0], chords: [0, -1, -6, 3] },
  // Hot Dog Kingdom: a bouncy royal march in the wilds, a stately fanfare in the capital.
  'hot-dog-kingdom': { root: 62, stepMs: 200, voice: 'triangle',
    melody: [0, 4, 7, 4, 9, 7, 4, null, 5, 9, 12, 9, 7, 5, 2, null], chords: [0, 5, 7, 5] },
  'frankfurt-city': { root: 67, stepMs: 280, voice: 'triangle',
    melody: [0, 0, 7, null, 7, 9, 7, 5, 4, null, 4, 5, 7, 4, 2, 0], chords: [0, 7, 5, 0] },
  interior: { root: 69, stepMs: 370, voice: 'sine',
    melody: [4, 7, 11, null, 9, 7, 4, null, 2, 5, 9, 7, 5, 2, 0, null], chords: [0, 4, 5, 0] },
};

const fallbackZones = {
  town: 'havenbrook-town',
  meadow: 'training-meadow',
  wilds: 'east-wilds',
  snow: 'frostpeak-mountains',
  volcano: 'obsidian-cinderlands',
} as const;

export type BgmTheme = keyof typeof fallbackZones;

export function zoneScore(zoneId: string, fallback: BgmTheme, indoors: boolean): ZoneScore {
  return scores[indoors ? 'interior' : zoneId] ?? scores[fallbackZones[fallback]];
}

export function noteFrequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

export function nightInterval(interval: number): number {
  const pitch = ((interval % 12) + 12) % 12;
  return pitch === 4 || pitch === 9 || pitch === 11 ? interval - 1 : interval;
}
