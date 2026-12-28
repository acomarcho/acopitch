import * as Data from 'effect/Data';
import * as Effect from 'effect/Effect';
import * as Option from 'effect/Option';

import { type GuessLevel, type GuessQuestion, judgeGuess, makeGuessQuestions } from '@/core/guess';
import { starsFor } from '@/core/levels';
import { isCorrect, type Take } from '@/core/music';

import { Progress } from './Progress';
import { makeSession, type SessionState, type SharedEvent, type SharedPhase } from './Session';

type OwnPhase = Data.TaggedEnum<{
  /** The student listens and answers. `picked` is the sound they chose but did not check yet. */
  Guessing: { readonly picked: Option.Option<number> };
  Result: { readonly take: Take };
}>;
export type GuessPhase = SharedPhase | OwnPhase;
export const GuessPhase = Data.taggedEnum<GuessPhase>();

export type GuessEvent =
  | SharedEvent
  | Data.TaggedEnum<{
      /** Plays a sound and marks it as the choice. */
      Pick: { readonly pitch: number };
      Answer: { readonly pitch: number };
    }>;
export const GuessEvent = Data.taggedEnum<GuessEvent>();

export interface GuessState extends SessionState {
  readonly questions: ReadonlyArray<GuessQuestion>;
  readonly phase: GuessPhase;
}

/** One run through a level of the note guessing trainer. It never opens the microphone. */
export const makeGuessLesson = Effect.fn('makeGuessLesson')(function* (level: GuessLevel) {
  const progress = yield* Progress;
  const questions = yield* makeGuessQuestions(level);
  const session = yield* makeSession<GuessState, GuessEvent>({
    mode: 'pick',
    index: 0,
    questions,
    phase: GuessPhase.Intro(),
    playing: Option.none(),
  });
  const { state, events, patch, show, waitFor, waitAndReplay, play, playAside } = session;

  /** Plays sounds until the student answers. Any tap cuts off the sound before it. */
  const guess = Effect.fnUntraced(function* (question: GuessQuestion) {
    let picked = Option.none<number>();
    let sounds: ReadonlyArray<number> = question.kind === 'name' ? [question.pitch] : [];
    while (true) {
      yield* show(GuessPhase.Guessing({ picked }));
      const event = yield* Effect.raceFirst(
        Effect.forEach(sounds, (pitch) => play(pitch)).pipe(Effect.andThen(Effect.never)),
        waitFor('Answer', 'Pick', 'Listen')
      );
      if (event._tag === 'Answer') return judgeGuess(question, event.pitch);
      if (event._tag === 'Pick') picked = Option.some(event.pitch);
      sounds = event._tag === 'Pick' ? [event.pitch] : event.pitches;
    }
  });

  /** True when the answer was right. */
  const ask = Effect.fnUntraced(function* (question: GuessQuestion) {
    while (true) {
      const outcome = yield* session.orTrouble(guess(question));
      // The sound broke and the student wants another try.
      if ('_tag' in outcome) continue;
      const correct = isCorrect(outcome);
      yield* show(GuessPhase.Result({ take: outcome }));
      yield* playAside(...(correct ? [outcome.target] : [outcome.pitch, outcome.target]));
      yield* waitAndReplay('Next');
      return correct;
    }
  });

  const run = Effect.gen(function* () {
    yield* waitAndReplay('Start');
    let correct = 0;
    for (const [index, question] of questions.entries()) {
      yield* patch({ index });
      const last = questions[index - 1];
      if (last) yield* session.cleanUp([last.pitch]);
      if (yield* ask(question)) correct++;
    }
    const stars = starsFor(correct, questions.length);
    if (stars > 0) yield* progress.finish(level, stars);
    yield* show(GuessPhase.Finished({ correct, total: questions.length, stars }));
  });

  return { state, events, run };
});
