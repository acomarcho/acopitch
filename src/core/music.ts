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

/**
 * The lowest and highest pitch a lesson may play or ask for. Saved progress uses the ids
 * `low` and `high`, so they stay as they are.
 */
export const VOICES: Record<Voice, { name: string; lowest: number; highest: number; range: string }> =
  {
    low: { name: 'Male', lowest: 43, highest: 67, range: 'G2 – G4' },
    high: { name: 'Female', lowest: 53, highest: 76, range: 'F3 – E5' },
  };

export const pitchOf = (note: Note, key: number): number => key + NOTES[note].semitones;

/**
 * The DOs a question can use: the whole scale above each of them fits the voice.
 * High DO has to be sung an octave up, so its keys stop early to stay comfortable.
 */
export const keysFor = (voice: Voice, note: Note): ReadonlyArray<number> => {
  const { lowest, highest } = VOICES[voice];
  const fitting = highest - pitchOf('HIGH_DO', lowest) + 1;
  return Array.from({ length: note === 'HIGH_DO' ? 8 : fitting }, (_, i) => lowest + i);
};

export const midiToHz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
export const hzToMidi = (hz: number): number => 69 + 12 * Math.log2(hz / 440);

/**
 * How far off a hum may be, in semitones. In recordings of ordinary people, only 73% of the steps
 * between notes are within half a semitone and 89% within this. One whole key off is still wrong.
 */
export const TOLERANCE = 0.75;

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

/**
 * Where a hum sits on the scale, counted in steps: 0 is DO, 2 is MI, 7 is high DO. It uses the
 * octave the answer is judged in, so it lands on the asked note exactly when the hum is right.
 */
export const placeHum = (note: Note, key: number, pitch: number): { step: number; right: boolean } => {
  const take = judgeHum(note, key, pitch);
  const semitones = NOTES[note].semitones + take.offset;
  const steps = SCALE.map((n) => NOTES[n].semitones);
  const last = steps.length - 1;
  const below = Math.max(0, Math.min(last - 1, steps.findLastIndex((s) => s <= semitones)));
  const step = below + (semitones - steps[below]!) / (steps[below + 1]! - steps[below]!);
  return { step: Math.max(-0.5, Math.min(last + 0.5, step)), right: isCorrect(take) };
};

export const judgePick = (note: Note, key: number, pitch: number): Take => {
  const target = pitchOf(note, key);
  return { pitch, target, offset: pitch - target };
};
