import * as Data from 'effect/Data';
import * as Effect from 'effect/Effect';
import * as Option from 'effect/Option';
import * as Stream from 'effect/Stream';
import * as SubscriptionRef from 'effect/SubscriptionRef';

import { starsFor } from '@/core/levels';
import {
  makeMelody,
  makeRounds,
  matchAnswers,
  MELODY_SECONDS,
  type Round,
  type Stage,
  startHums,
  stepHums,
} from '@/core/memory';
import { isCorrect, type Take } from '@/core/music';
import { readPitch } from '@/core/pitch';

import { MicFailed, type SoundFailed } from './errors';
import { Progress, type Save } from './Progress';
import { makeSession, type SessionState, type SharedEvent, type SharedPhase } from './Session';

/** Long enough to take a note in. */
const REMEMBER_SECONDS = 4;
/** Quiet time to settle the notes in the head, before the melody starts. */
const PAUSE_SECONDS = 2;
/** How often the ring moves on when no melody plays. */
const SILENT_STEP = 0.25;

export type MemoryPhase =
  | SharedPhase
  | Data.TaggedEnum<{
      /** The notes to remember are playing. `at` counts the finished ones, all of them in the pause. */
      Remember: { readonly at: number };
      /** Waiting, while a melody gets in the way or in silence. */
      Distract: { readonly progress: number; readonly secondsLeft: number };
      Humming: {
        readonly saved: ReadonlyArray<number>;
        readonly progress: number;
        /** The last hum is saved, and the student has to stop before the next one. */
        readonly ending: boolean;
      };
      Picking: { readonly picked: ReadonlyArray<number> };
      /** One take for each note of the round, in the order they were played. */
      Result: { readonly takes: ReadonlyArray<Take> };
    }>;
export const MemoryPhase = Data.taggedEnum<MemoryPhase>();

export type MemoryEvent =
  | SharedEvent
  | Data.TaggedEnum<{
      /** Selects a sound, or lets go of it. */
      Pick: { readonly pitch: number };
      Submit: {};
      /** Throws away the last saved hum. */
      Undo: {};
    }>;
export const MemoryEvent = Data.taggedEnum<MemoryEvent>();

export interface MemoryState extends SessionState {
  /** Made at the start, when the student has chosen a voice. */
  readonly rounds: ReadonlyArray<Round>;
  readonly phase: MemoryPhase;
}

/** One run through a stage: hear notes, get distracted, then give the notes back. */
export const makeMemoryLesson = Effect.fn('makeMemoryLesson')(function* (stage: Stage) {
  const progress = yield* Progress;
  const session = yield* makeSession<MemoryState, MemoryEvent>({
    mode: 'hum',
    index: 0,
    rounds: [],
    phase: MemoryPhase.Intro(),
    playing: Option.none(),
  });
  const { state, events, patch, show, waitFor, waitAndReplay, play, playAside } = session;

  const distract = Effect.fnUntraced(function* (
    round: Round,
    { melody = false, melodySeconds: total = MELODY_SECONDS[0] }: Save
  ) {
    let passed = 0;
    /** Moves the ring on, then waits for this part to end. */
    const wait = Effect.fnUntraced(function* (
      seconds: number,
      part: Effect.Effect<void, SoundFailed>
    ) {
      // Rounded, because adding up fifths of a second leaves tiny errors that would show.
      const secondsLeft = Math.ceil(Number((total - passed).toFixed(3)));
      yield* show(MemoryPhase.Distract({ progress: passed / total, secondsLeft }));
      yield* part;
      passed += seconds;
    });
    if (melody) {
      for (const { pitch, seconds } of yield* makeMelody(round.notes, total)) {
        yield* wait(seconds, session.speaker.play(pitch, seconds));
      }
    } else {
      yield* wait(SILENT_STEP, Effect.sleep(`${SILENT_STEP} seconds`)).pipe(
        Effect.repeat({ times: Math.round(total / SILENT_STEP) - 1 })
      );
    }
  });

  const hear = Effect.fnUntraced(function* (round: Round) {
    const { mode } = yield* SubscriptionRef.get(state);
    // Read before the notes, so changing a setting never touches a round that already started.
    const settings = yield* SubscriptionRef.get(progress.save);
    // Opened before the notes, so a permission popup does not come between them and the answer.
    if (mode === 'hum') yield* session.openMic;
    for (const [at, note] of round.notes.entries()) {
      yield* show(MemoryPhase.Remember({ at }));
      yield* play(note, REMEMBER_SECONDS);
    }
    yield* show(MemoryPhase.Remember({ at: round.notes.length }));
    yield* Effect.sleep(`${PAUSE_SECONDS} seconds`);
    yield* distract(round, settings);
  }, Effect.scoped);

  /** Listens until every note has a hum. `before` holds the ones that are already saved. */
  const listen = Effect.fnUntraced(function* (round: Round, before: ReadonlyArray<number>) {
    yield* show(MemoryPhase.Humming({ saved: before, progress: 0, ending: false }));
    const frames = yield* session.openMic;
    const done = yield* frames.pipe(
      Stream.map(readPitch),
      Stream.mapAccum(() => startHums(before), stepHums),
      Stream.tap((status) => show(MemoryPhase.Humming(status))),
      Stream.filter(({ saved }) => saved.length === round.notes.length),
      Stream.runHead
    );
    return yield* Option.match(done, {
      onNone: () => Effect.fail(new MicFailed({ cause: 'The microphone stopped' })),
      onSome: ({ saved }) => Effect.succeed(matchAnswers(round.notes, saved, 'hum')),
    });
  }, Effect.scoped);

  const humAnswers = Effect.fnUntraced(function* (round: Round) {
    let saved: ReadonlyArray<number> = [];
    while (true) {
      const outcome = yield* Effect.raceFirst(listen(round, saved), waitFor('Undo', 'ChangeMode'));
      if (!('_tag' in outcome) || outcome._tag === 'ChangeMode') return outcome;
      const { phase } = yield* SubscriptionRef.get(state);
      saved = phase._tag === 'Humming' ? phase.saved.slice(0, -1) : [];
    }
  });

  const pickAnswers = Effect.fnUntraced(function* (round: Round) {
    let picked: ReadonlyArray<number> = [];
    while (true) {
      yield* show(MemoryPhase.Picking({ picked }));
      const event = yield* waitAndReplay('Pick', 'Submit', 'ChangeMode');
      if (event._tag === 'ChangeMode') return event;
      if (event._tag === 'Pick') {
        const { pitch } = event;
        // One too many lets go of the oldest, so trying out sounds never gets stuck.
        picked = picked.includes(pitch)
          ? picked.filter((other) => other !== pitch)
          : [...picked, pitch].slice(-round.notes.length);
        yield* playAside(pitch);
      } else if (picked.length === round.notes.length) {
        return matchAnswers(round.notes, picked, 'pick');
      }
    }
  });

  /** Changing between humming and picking does not play the notes again. */
  const recall = Effect.fnUntraced(function* (round: Round) {
    while (true) {
      const { mode } = yield* SubscriptionRef.get(state);
      const outcome = mode === 'hum' ? yield* humAnswers(round) : yield* pickAnswers(round);
      if (!('_tag' in outcome)) return outcome;
      yield* patch({ mode: outcome.mode });
    }
  });

  /** After trouble the round starts over, because the notes are likely forgotten by then. */
  const answer = Effect.fnUntraced(function* (round: Round) {
    while (true) {
      const attempt = Effect.gen(function* () {
        const change = yield* Effect.raceFirst(hear(round), waitFor('ChangeMode'));
        return change ?? (yield* recall(round));
      });
      const outcome = yield* session.orTrouble(attempt);
      if (!('_tag' in outcome)) return outcome;
      if (outcome._tag === 'ChangeMode') yield* patch({ mode: outcome.mode });
    }
  });

  /** Plays one round until it is right or the student moves on. True when right at once. */
  const ask = Effect.fnUntraced(function* (round: Round) {
    for (let attempt = 1; ; attempt++) {
      const takes = yield* answer(round);
      yield* show(MemoryPhase.Result({ takes }));
      yield* playAside(...round.notes);
      const { _tag } = yield* waitAndReplay('TryAgain', 'Next');
      if (_tag === 'Next') return attempt === 1 && takes.every(isCorrect);
    }
  });

  const run = Effect.gen(function* () {
    const { mode } = yield* waitFor('Start');
    const { voice } = yield* SubscriptionRef.get(progress.save);
    const rounds = yield* makeRounds(stage, voice);
    yield* patch({ mode, rounds });
    let correct = 0;
    for (const [index, round] of rounds.entries()) {
      yield* patch({ index });
      const last = rounds[index - 1];
      if (last) yield* session.cleanUp(last.notes);
      if (yield* ask(round)) correct++;
    }
    const stars = starsFor(correct, rounds.length);
    if (stars > 0) yield* progress.finish(stage, stars);
    yield* show(MemoryPhase.Finished({ correct, total: rounds.length, stars }));
  });

  return { state, events, run };
});
