import * as Arr from 'effect/Array';
import * as Effect from 'effect/Effect';
import * as Option from 'effect/Option';
import * as Random from 'effect/Random';

import { emptyHold, type Hold, stepHold } from './hold';
import { isCorrect, judgeHum, judgePick, type Take, type Voice, VOICES } from './music';
import type { Reading } from './pitch';

export interface Stage {
  readonly id: string;
  readonly title: string;
  /** How many notes to remember at once. */
  readonly count: number;
  readonly rounds: number;
  /** How many sounds to choose from when the student can't hum. */
  readonly options: number;
}

export const STAGES: ReadonlyArray<Stage> = [
  { id: 'memory-1', title: '1 note', count: 1, rounds: 5, options: 3 },
  { id: 'memory-2', title: '2 notes', count: 2, rounds: 5, options: 4 },
  { id: 'memory-3', title: '3 notes', count: 3, rounds: 5, options: 6 },
];

/** How long the melody between hearing and answering can last, in seconds. */
export const MELODY_SECONDS = [10, 5] as const;
export type MelodySeconds = (typeof MELODY_SECONDS)[number];

export interface Round {
  readonly notes: ReadonlyArray<number>;
  readonly options: ReadonlyArray<number>;
}

/** Semitones between two pitches when octaves don't matter, from 0 to 6. */
const apart = (a: number, b: number): number => {
  const up = (((a - b) % 12) + 12) % 12;
  return Math.min(up, 12 - up);
};

/** Any octave counts for a hum, so two notes an octave apart could not be told apart. */
const pickNotes = Effect.fnUntraced(function* (
  count: number,
  range: ReadonlyArray<number>,
  previous: number | undefined
) {
  const notes: Array<number> = [];
  for (const pitch of yield* Random.shuffle(range)) {
    if (notes.length === count) break;
    const [first] = notes;
    const fits =
      first === undefined
        ? previous === undefined || apart(pitch, previous) >= 2
        : Math.abs(pitch - first) <= 12 && notes.every((note) => apart(pitch, note) >= 2);
    if (fits) notes.push(pitch);
  }
  return notes;
});

const pickOptions = Effect.fnUntraced(function* (
  count: number,
  range: ReadonlyArray<number>,
  notes: ReadonlyArray<number>
) {
  const options = [...notes];
  for (const pitch of yield* Random.shuffle(range)) {
    if (options.length === count) break;
    // An octave of a right note would sound right, so it is not a fair wrong answer.
    const fits =
      options.every((option) => Math.abs(pitch - option) >= 2) &&
      notes.every((note) => apart(pitch, note) > 0);
    if (fits) options.push(pitch);
  }
  return yield* Random.shuffle(options);
});

export const makeRounds = Effect.fn('makeRounds')(function* (stage: Stage, voice: Voice) {
  const { lowest, highest } = VOICES[voice];
  const range = Arr.range(lowest, highest);
  const rounds: Array<Round> = [];
  while (rounds.length < stage.rounds) {
    const notes = yield* pickNotes(stage.count, range, rounds.at(-1)?.notes[0]);
    rounds.push({ notes, options: yield* pickOptions(stage.options, range, notes) });
  }
  return rounds;
});

export interface MelodyNote {
  readonly pitch: number;
  readonly seconds: number;
}

/** The shortest note of the melody. Every group of notes below lasts four of these. */
const TICK = 0.2;
const RHYTHMS = [
  [1, 1, 2],
  [2, 1, 1],
  [1, 1, 1, 1],
] as const;
/** The five notes of a children's tune. Any order of them sounds friendly. */
const FRIENDLY = [0, 2, 4, 7, 9];
const MELODY_RANGE = Arr.range(60, 78);

/** Two small ideas that keep coming back, which makes it a tune and not random beeps. */
export const makeMelody = Effect.fn('makeMelody')(function* (
  notes: ReadonlyArray<number>,
  seconds: number
) {
  // Hearing an asked note again would help, so it uses a key with as few of them as possible.
  const keys = Arr.range(0, 11).map((key) =>
    MELODY_RANGE.filter((p) => FRIENDLY.includes((p - key + 12) % 12))
  );
  const giveaways = (key: ReadonlyArray<number>) =>
    notes.filter((note) => key.some((pitch) => apart(pitch, note) === 0)).length;
  const fewest = Math.min(...keys.map(giveaways));
  const ladder = yield* Random.choice(
    keys.filter((key) => giveaways(key) === fewest) as [Array<number>, ...Array<Array<number>>]
  );

  const idea = Effect.gen(function* () {
    const rhythm = yield* Random.choice(RHYTHMS);
    const steps = yield* Effect.forEach(rhythm, () => Random.choice([-2, -1, 1, 1, 2] as const));
    return rhythm.map((ticks, i) => ({ ticks, step: steps[i]! }));
  });
  const [a, b] = [yield* idea, yield* idea];

  const melody: Array<MelodyNote> = [];
  let at = ladder.length >> 1;
  let left = Math.round(seconds / TICK);
  for (let group = 0; left > 0; group++) {
    for (const { ticks, step } of group % 4 === 2 ? b : a) {
      if (left === 0) break;
      const next = at + step;
      at = next < 0 || next >= ladder.length ? at - step : next;
      const length = Math.min(ticks, left);
      melody.push({ pitch: ladder[at]!, seconds: length * TICK });
      left -= length;
    }
  }
  return melody;
});

const orders = (values: ReadonlyArray<number>): ReadonlyArray<ReadonlyArray<number>> =>
  values.length < 2
    ? [values]
    : values.flatMap((value, i) =>
        orders(values.filter((_, j) => j !== i)).map((rest) => [value, ...rest])
      );

/**
 * Pairs every asked note with one answer, in the way that gets the most right. The order of the
 * answers does not matter, and one answer never counts for two notes.
 */
export const matchAnswers = (
  notes: ReadonlyArray<number>,
  answers: ReadonlyArray<number>,
  how: 'hum' | 'pick'
): ReadonlyArray<Take> => {
  const judge = how === 'hum' ? judgeHum : judgePick;
  const cost = (takes: ReadonlyArray<Take>) =>
    takes.reduce((sum, take) => sum + (isCorrect(take) ? 0 : 1000) + Math.abs(take.offset), 0);
  return orders(answers)
    .map((order) => notes.map((note, i) => judge('DO', note, order[i]!)))
    .reduce((best, takes) => (cost(takes) < cost(best) ? takes : best));
};

/** Silence this long separates two hums. */
const BREATH_SECONDS = 0.3;

export interface Hums {
  readonly saved: ReadonlyArray<number>;
  readonly hold: Hold;
  /** When the last hum was still heard. Set until the student stops, so it is not saved twice. */
  readonly ending: Option.Option<number>;
}

export interface HumsStatus {
  readonly saved: ReadonlyArray<number>;
  readonly progress: number;
  /** The last hum is saved but still going on. */
  readonly ending: boolean;
}

/** Collects one steady hum after the other. Shaped for `Stream.mapAccum`. */
export const stepHums = (
  hums: Hums,
  reading: Reading
): readonly [Hums, ReadonlyArray<HumsStatus>] => {
  const give = (next: Hums, progress = 0): readonly [Hums, ReadonlyArray<HumsStatus>] => [
    next,
    [{ saved: next.saved, progress, ending: Option.isSome(next.ending) }],
  ];
  if (Option.isSome(hums.ending)) {
    if (Option.isSome(reading.pitch)) return give({ ...hums, ending: Option.some(reading.at) });
    const quiet = reading.at - hums.ending.value >= BREATH_SECONDS;
    return give(quiet ? { ...hums, hold: emptyHold, ending: Option.none() } : hums);
  }
  const [hold, [status]] = stepHold(hums.hold, reading);
  if (status === undefined || Option.isNone(status.answer)) {
    return give({ ...hums, hold }, status?.progress);
  }
  const saved = [...hums.saved, status.answer.value];
  return give({ saved, hold: emptyHold, ending: Option.some(reading.at) });
};

export const startHums = (saved: ReadonlyArray<number>): Hums => ({
  saved,
  hold: emptyHold,
  ending: Option.none(),
});
