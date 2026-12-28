import * as Arr from 'effect/Array';
import * as Effect from 'effect/Effect';
import * as Random from 'effect/Random';

import type { Take } from './music';

/** A note name, counted in semitones above C: 0 is C, 1 is D♭, 11 is B. */
export type NoteName = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;

export const NOTE_NAMES = [
  'C',
  'D♭',
  'D',
  'E♭',
  'E',
  'F',
  'G♭',
  'G',
  'A♭',
  'A',
  'B♭',
  'B',
] as const;
export const ALL_NAMES = Arr.range(0, 11) as ReadonlyArray<NoteName>;
export const WHITE_KEYS: ReadonlyArray<NoteName> = [0, 2, 4, 5, 7, 9, 11];
export const BLACK_KEYS: ReadonlyArray<NoteName> = [1, 3, 6, 8, 10];

/** The pitch of the C that each octave starts on. */
export const OCTAVES = { low: 48, middle: 60, high: 72 } as const;
export type Octave = keyof typeof OCTAVES;

export interface GuessLevel {
  readonly id: string;
  readonly title: string;
  /** The note this level introduces, if it is a single one. */
  readonly introduces?: NoteName;
  readonly checkpoint?: boolean;
  /** Every note that can be asked, from low to high. */
  readonly notes: ReadonlyArray<NoteName>;
  readonly octaves: ReadonlyArray<Octave>;
  readonly questions: number;
}

export interface GuessUnit {
  readonly title: string;
  readonly subtitle: string;
  readonly levels: ReadonlyArray<GuessLevel>;
}

/** Few enough to stay short, because the ears get cleaned before every question. */
const QUESTIONS = 8;
/** Enough to ask every note once. */
const CHECKPOINT_QUESTIONS = 12;

const ANY: ReadonlyArray<Octave> = ['low', 'middle', 'high'];

const meet = (note: NoteName, known: ReadonlyArray<NoteName>): GuessLevel => ({
  id: `guess-middle-${note}`,
  title: NOTE_NAMES[note],
  introduces: note,
  notes: [...known, note].sort((a, b) => a - b),
  octaves: ['middle'],
  questions: QUESTIONS,
});

/** The first few of these notes. */
const upTo = (
  unit: string,
  count: number,
  notes: ReadonlyArray<NoteName>,
  octaves: ReadonlyArray<Octave>
): GuessLevel => ({
  id: `guess-${unit}-${count}`,
  title: `${NOTE_NAMES[notes[0]!]} to ${NOTE_NAMES[notes[count - 1]!]}`,
  notes: notes.slice(0, count),
  octaves,
  questions: QUESTIONS,
});

const checkpoint = (
  unit: string,
  notes: ReadonlyArray<NoteName>,
  octaves: ReadonlyArray<Octave>,
  questions = CHECKPOINT_QUESTIONS
): GuessLevel => ({
  id: `guess-${unit}-check`,
  title: 'Checkpoint',
  checkpoint: true,
  notes,
  octaves,
  questions,
});

/**
 * C is home: the first levels add one note at a time to it. Then the same notes come back in the
 * other octaves, and in the end in all of them at once.
 */
export const GUESS_UNITS: ReadonlyArray<GuessUnit> = [
  {
    title: 'Around middle C',
    subtitle: 'White keys, middle octave',
    levels: [
      ...WHITE_KEYS.slice(1).map((note, i) => meet(note, WHITE_KEYS.slice(0, i + 1))),
      checkpoint('white', WHITE_KEYS, ['middle']),
    ],
  },
  {
    title: 'The black keys',
    subtitle: 'All 12 notes, middle octave',
    levels: [
      ...BLACK_KEYS.map((note, i) => meet(note, [...WHITE_KEYS, ...BLACK_KEYS.slice(0, i)])),
      checkpoint('black', ALL_NAMES, ['middle']),
    ],
  },
  {
    title: 'The basement',
    subtitle: 'White keys, low octave',
    levels: [
      ...[3, 5, 7].map((count) => upTo('low', count, WHITE_KEYS, ['low'])),
      checkpoint('low', WHITE_KEYS, ['low', 'middle']),
    ],
  },
  {
    title: 'The attic',
    subtitle: 'White keys, high octave',
    levels: [
      ...[3, 5, 7].map((count) => upTo('high', count, WHITE_KEYS, ['high'])),
      checkpoint('high', WHITE_KEYS, ['middle', 'high']),
    ],
  },
  {
    title: 'White key master',
    subtitle: 'White keys, any octave',
    levels: [
      ...[3, 4, 5, 7].map((count) => upTo('any-white', count, WHITE_KEYS, ANY)),
      checkpoint('any-white', WHITE_KEYS, ANY),
    ],
  },
  {
    title: 'Black key master',
    subtitle: 'Black keys, any octave',
    levels: [
      ...[2, 4].map((count) => upTo('any-black', count, BLACK_KEYS, ANY)),
      checkpoint('any-black', BLACK_KEYS, ANY),
    ],
  },
  {
    title: 'Perfect pitch',
    subtitle: '12 notes, 3 octaves, no mercy',
    levels: [
      {
        id: 'guess-all-low',
        title: 'Low and middle',
        notes: ALL_NAMES,
        octaves: ['low', 'middle'],
        questions: CHECKPOINT_QUESTIONS,
      },
      {
        id: 'guess-all-high',
        title: 'Middle and high',
        notes: ALL_NAMES,
        octaves: ['middle', 'high'],
        questions: CHECKPOINT_QUESTIONS,
      },
      {
        id: 'guess-all-any',
        title: 'All octaves',
        notes: ALL_NAMES,
        octaves: ANY,
        questions: CHECKPOINT_QUESTIONS,
      },
      checkpoint('all', ALL_NAMES, ANY, 16),
    ],
  },
];

export const GUESS_LEVELS: ReadonlyArray<GuessLevel> = GUESS_UNITS.flatMap((unit) => unit.levels);

export interface GuessQuestion {
  /** `name`: a note plays, which one is it? `find`: which of these sounds is the note? */
  readonly kind: 'name' | 'find';
  /** The right answer. */
  readonly pitch: number;
  /** The sounds of a `find` question, in the order they are shown. Empty for `name`. */
  readonly options: ReadonlyArray<number>;
}

export const nameOf = (pitch: number): NoteName => (((pitch % 12) + 12) % 12) as NoteName;

/** The C a level compares with. The same one for every question, so it never hints at the octave. */
export const homeOf = ({ octaves }: GuessLevel): number =>
  OCTAVES[octaves.includes('middle') ? 'middle' : octaves[0]!];

/** The note with this name in the same octave as another pitch. */
export const inOctaveOf = (pitch: number, name: NoteName): number => pitch - nameOf(pitch) + name;

/** One question in this many asks for the sound instead of the name. */
const FIND_EVERY = 4;
const MOST_OPTIONS = 4;

/** Checkpoints ask every note evenly. Other levels give the new note half of the questions. */
const pickNames = Effect.fnUntraced(function* (level: GuessLevel) {
  const fresh = level.introduces;
  const known = yield* Random.shuffle(level.notes.filter((note) => note !== fresh));
  const cycle = (count: number) => Arr.makeBy(count, (i) => known[i % known.length]!);
  if (fresh === undefined) return yield* Random.shuffle(cycle(level.questions));
  const half = level.questions >> 1;
  const rest = [...cycle(level.questions - half), ...Arr.replicate(fresh, half - 1)];
  // The new note goes first while it is still in the ear.
  return [fresh, ...(yield* Random.shuffle(rest))];
});

export const makeGuessQuestions = Effect.fn('makeGuessQuestions')(function* (level: GuessLevel) {
  const somewhere = (name: NoteName) =>
    Random.choice(level.octaves as [Octave, ...Array<Octave>]).pipe(
      Effect.map((octave) => OCTAVES[octave] + name)
    );
  return yield* Effect.forEach(
    yield* pickNames(level),
    Effect.fnUntraced(function* (name, i) {
      const pitch = yield* somewhere(name);
      if (i % FIND_EVERY !== FIND_EVERY - 1) {
        return { kind: 'name', pitch, options: [] } satisfies GuessQuestion;
      }
      const others = yield* Random.shuffle(level.notes.filter((note) => note !== name));
      const wrong = yield* Effect.forEach(others.slice(0, MOST_OPTIONS - 1), somewhere);
      const options = yield* Random.shuffle([pitch, ...wrong]);
      return { kind: 'find', pitch, options } satisfies GuessQuestion;
    })
  );
});

/** What was answered next to what was right. */
export const judgeGuess = (question: GuessQuestion, guess: number): Take => ({
  pitch: guess,
  target: question.pitch,
  offset: guess - question.pitch,
});
