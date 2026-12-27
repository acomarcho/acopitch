import * as Data from 'effect/Data';
import * as Effect from 'effect/Effect';
import * as Option from 'effect/Option';
import * as Stream from 'effect/Stream';
import * as SubscriptionRef from 'effect/SubscriptionRef';

import { emptyHold, stepHold } from '@/core/hold';
import { type Level, starsFor } from '@/core/levels';
import {
  type Direction,
  isCorrect,
  judgeHum,
  judgePick,
  type Note,
  pitchOf,
  SCALE,
  type Take,
} from '@/core/music';
import { readPitch } from '@/core/pitch';
import { makeQuestions, type Question } from '@/core/questions';

import { MicFailed, type SoundFailed } from './errors';
import { Progress } from './Progress';
import { makeSession, type SessionState, type SharedEvent, type SharedPhase } from './Session';

/** Short enough to hear the scale as one line, long enough to follow each step. */
const SCALE_NOTE_SECONDS = 0.65;

type LessonPhase = Data.TaggedEnum<{
  /** DO is playing, or the whole scale and then DO. */
  Cue: {};
  Humming: {
    readonly progress: number;
    readonly heard: boolean;
    /** The pitch right now. */
    readonly pitch: Option.Option<number>;
  };
  Picking: { readonly picked: Option.Option<number> };
  /** The answer was off. The student works out in which direction before being told. */
  Comparing: { readonly take: Take };
  Result: { readonly take: Take; readonly guess: Option.Option<Direction> };
}>;
export type Phase = SharedPhase | LessonPhase;
export const Phase = Data.taggedEnum<Phase>();

export type LessonEvent =
  | SharedEvent
  | Data.TaggedEnum<{
      /** Plays the scale of this question from DO to high DO. */
      PlayScale: {};
      Pick: { readonly pitch: number };
      Submit: {};
      Guess: { readonly direction: Direction };
    }>;
export const LessonEvent = Data.taggedEnum<LessonEvent>();

export interface LessonState extends SessionState {
  /** Made at the start, when the student has chosen a voice. */
  readonly questions: ReadonlyArray<Question>;
  readonly phase: Phase;
  /** The step that is sounding while the whole scale plays. */
  readonly scaleNote: Option.Option<Note>;
}

/**
 * One run through a level. The screen reads `state` and sends events. `run` is the lesson itself,
 * written top to bottom, and finishes with the level.
 */
export const makeLesson = Effect.fn('makeLesson')(function* (level: Level) {
  const progress = yield* Progress;
  const session = yield* makeSession<LessonState, LessonEvent>({
    mode: 'hum',
    index: 0,
    questions: [],
    phase: Phase.Intro(),
    playing: Option.none(),
    scaleNote: Option.none(),
  });
  const { state, events, patch, show, waitFor, waitAndReplay, play, aside, playAside } = session;

  const playScale = (question: Question) =>
    Effect.forEach(
      SCALE,
      (note) =>
        patch({ scaleNote: Option.some(note) }).pipe(
          Effect.andThen(session.speaker.play(pitchOf(note, question.key), SCALE_NOTE_SECONDS))
        ),
      { discard: true }
    ).pipe(Effect.ensuring(patch({ scaleNote: Option.none() })));

  const cue = (question: Question) => show(Phase.Cue()).pipe(Effect.andThen(play(question.key)));

  /** Listens until the student has held one steady note. */
  const humAnswer = Effect.fnUntraced(function* (question: Question) {
    // Opened before DO plays, so a permission popup does not cover the sound.
    const frames = yield* session.openMic;
    yield* cue(question);
    yield* show(Phase.Humming({ progress: 0, heard: false, pitch: Option.none() }));
    const pitch = yield* frames.pipe(
      Stream.map(readPitch),
      Stream.mapAccum(() => emptyHold, stepHold),
      Stream.tap(({ progress, pitch }) =>
        SubscriptionRef.update(state, (s) => {
          const heard = progress > 0 || (s.phase._tag === 'Humming' && s.phase.heard);
          return { ...s, phase: Phase.Humming({ progress, heard, pitch }) };
        })
      ),
      Stream.map((status) => status.answer),
      Stream.filter(Option.isSome),
      Stream.runHead
    );
    return yield* Option.match(Option.flatten(pitch), {
      onNone: () => Effect.fail(new MicFailed({ cause: 'The microphone stopped' })),
      onSome: (value) => Effect.succeed(judgeHum(question.note, question.key, value)),
    });
  }, Effect.scoped);

  const pickAnswer = Effect.fnUntraced(function* (question: Question) {
    let picked = Option.none<number>();
    while (true) {
      yield* show(Phase.Picking({ picked }));
      const event = yield* waitAndReplay('Pick', 'Submit', 'PlayScale', 'ChangeMode');
      if (event._tag === 'ChangeMode') return event;
      if (event._tag === 'PlayScale') {
        yield* aside(playScale(question));
      } else if (event._tag === 'Pick') {
        picked = Option.some(event.pitch);
        yield* playAside(event.pitch);
      } else if (Option.isSome(picked)) {
        return judgePick(question.note, question.key, picked.value);
      }
    }
  });

  /** Gets one answer. Replaying notes or changing between humming and picking starts over. */
  const answer = Effect.fnUntraced(function* (question: Question) {
    let scaleFirst = false;
    while (true) {
      const { mode } = yield* SubscriptionRef.get(state);
      // Before listening, or the microphone would hear the scale as the answer.
      const opening: Effect.Effect<void, SoundFailed> = scaleFirst
        ? show(Phase.Cue()).pipe(Effect.andThen(playScale(question)))
        : Effect.void;
      const attempt =
        mode === 'hum'
          ? Effect.raceFirst(
              opening.pipe(Effect.andThen(humAnswer(question))),
              waitFor('Listen', 'PlayScale', 'ChangeMode')
            )
          : Effect.raceFirst(cue(question), waitFor('ChangeMode')).pipe(
              Effect.flatMap((event) => (event ? Effect.succeed(event) : pickAnswer(question)))
            );
      const outcome = yield* session.orTrouble(attempt);
      if (!('_tag' in outcome)) return outcome;
      scaleFirst = outcome._tag === 'PlayScale';
      if (outcome._tag === 'ChangeMode') yield* patch({ mode: outcome.mode });
    }
  });

  /** Asks one question until it is right or the student moves on. True when right at once. */
  const ask = Effect.fnUntraced(function* (question: Question) {
    for (let attempt = 1; ; attempt++) {
      const take = yield* answer(question);
      if (isCorrect(take)) {
        yield* show(Phase.Result({ take, guess: Option.none() }));
        yield* playAside(take.target);
        yield* waitAndReplay('Next');
        return attempt === 1;
      }
      yield* show(Phase.Comparing({ take }));
      yield* playAside(take.pitch, take.target);
      const { direction } = yield* waitAndReplay('Guess');
      yield* show(Phase.Result({ take, guess: Option.some(direction) }));
      const { _tag } = yield* waitAndReplay('TryAgain', 'Next');
      if (_tag === 'Next') return false;
    }
  });

  const run = Effect.gen(function* () {
    const { mode } = yield* waitAndReplay('Start');
    const { voice } = yield* SubscriptionRef.get(progress.save);
    const questions = yield* makeQuestions(level, voice);
    yield* patch({ mode, questions });
    let correct = 0;
    for (const [index, question] of questions.entries()) {
      yield* patch({ index });
      const last = questions[index - 1];
      if (last) yield* session.cleanUp([last.key, pitchOf(last.note, last.key)]);
      if (yield* ask(question)) correct++;
    }
    const stars = starsFor(correct, questions.length);
    if (stars > 0) yield* progress.finish(level, stars);
    yield* show(Phase.Finished({ correct, total: questions.length, stars }));
  });

  return { state, events, run };
});
