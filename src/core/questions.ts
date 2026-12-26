import * as Arr from 'effect/Array';
import * as Effect from 'effect/Effect';
import * as Random from 'effect/Random';
import type { Level } from './levels';
import { keysFor, type Note, pitchOf, SCALE, type Voice } from './music';

export interface Question {
  readonly note: Note;
  /** The pitch of DO. */
  readonly key: number;
  /** Pitches to choose from when the student can't hum. One of them is right. */
  readonly options: ReadonlyArray<number>;
}

/** Every note of the level turns up at least once, and the new one the most. */
const pickNotes = Effect.fnUntraced(function* (level: Level) {
  const fresh = level.introduces;
  const known = yield* Random.shuffle(level.notes.filter((note) => note !== fresh));
  if (fresh === undefined) {
    return yield* Random.shuffle(Arr.makeBy(level.questions, (i) => known[i % known.length]!));
  }
  const reviews = known.length === 0 ? 0 : Math.max(level.questions >> 1, known.length);
  const rest = Arr.makeBy(level.questions - 1, (i) =>
    i < reviews ? known[i % known.length]! : fresh
  );
  // The new note goes first while it is still in the ear.
  return [fresh, ...(yield* Random.shuffle(rest))];
});

/** Wrong options are notes the student already met, filled up with others from the scale. */
const pickOptions = Effect.fnUntraced(function* (level: Level, note: Note, key: number) {
  const met = yield* Random.shuffle(level.notes.filter((other) => other !== note));
  const unmet = yield* Random.shuffle(
    SCALE.filter((other) => other !== note && !level.notes.includes(other))
  );
  const wrong = [...met, ...unmet].slice(0, level.notes.length === 1 ? 2 : 3);
  return (yield* Random.shuffle([note, ...wrong])).map((option) => pitchOf(option, key));
});

export const makeQuestions = Effect.fn('makeQuestions')(function* (level: Level, voice: Voice) {
  const questions: Array<Question> = [];
  for (const note of yield* pickNotes(level)) {
    const previous = questions.at(-1)?.key;
    const key = yield* Random.choice(
      keysFor(voice, note).filter((k) => k !== previous) as [number, ...Array<number>]
    );
    questions.push({ note, key, options: yield* pickOptions(level, note, key) });
  }
  return questions;
});
