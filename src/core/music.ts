/** Pitches are MIDI numbers (60 = middle C, 1 = one semitone) and may be fractional. */
export const NOTES = {
  DO: { name: 'DO', semitones: 0 },
  RE: { name: 'RE', semitones: 2 },
  MI: { name: 'MI', semitones: 4 },
  FA: { name: 'FA', semitones: 5 },
  SO: { name: 'SO', semitones: 7 },
  LA: { name: 'LA', semitones: 9 },
  SI: { name: 'SI', semitones: 11 },
  HIGH_DO: { name: 'high DO', semitones: 12 },
} as const;

export type Note = keyof typeof NOTES;
export const SCALE = Object.keys(NOTES) as ReadonlyArray<Note>;

export type Voice = 'low' | 'high';

/** Lowest DO for each voice. The other keys are the semitones above it. */
const LOWEST_DO: Record<Voice, number> = { low: 43, high: 55 };

/** High DO has to be sung an octave up, so its keys stop early to stay singable. */
export const keysFor = (voice: Voice, note: Note): ReadonlyArray<number> =>
  Array.from({ length: note === 'HIGH_DO' ? 8 : 12 }, (_, i) => LOWEST_DO[voice] + i);

export const pitchOf = (note: Note, key: number): number => key + NOTES[note].semitones;

export const midiToHz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
export const hzToMidi = (hz: number): number => 69 + 12 * Math.log2(hz / 440);

/** Half a semitone: closer to the right note than to any other piano key. */
export const TOLERANCE = 0.5;

export type Direction = 'higher' | 'lower';

/** What the student answered, and how far it is from the right note, in semitones. */
export interface Take {
  readonly pitch: number;
  /** The right note, in the octave the student used. */
  readonly target: number;
  readonly offset: number;
}

export const isCorrect = (take: Take): boolean => Math.abs(take.offset) <= TOLERANCE;
export const directionOf = (take: Take): Direction => (take.offset > 0 ? 'higher' : 'lower');

/**
 * Any octave counts, because voices differ. High DO is the exception: humming the DO
 * that was just played would otherwise pass, so only octaves above it are accepted.
 */
export const judgeHum = (note: Note, key: number, pitch: number): Take => {
  const written = pitchOf(note, key);
  const octaves = Math.round((pitch - written) / 12);
  const target = written + 12 * (note === 'HIGH_DO' ? Math.max(0, octaves) : octaves);
  return { pitch, target, offset: pitch - target };
};

export const judgePick = (note: Note, key: number, pitch: number): Take => {
  const target = pitchOf(note, key);
  return { pitch, target, offset: pitch - target };
};
