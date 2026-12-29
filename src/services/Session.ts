import * as Data from 'effect/Data';
import * as Effect from 'effect/Effect';
import * as FiberHandle from 'effect/FiberHandle';
import * as Option from 'effect/Option';
import * as Queue from 'effect/Queue';
import * as RcRef from 'effect/RcRef';
import * as SubscriptionRef from 'effect/SubscriptionRef';

import { type Stars, starsFor } from '@/core/levels';
import { makeMelody } from '@/core/memory';

import type { MicError, MicFailed, SoundFailed } from './errors';
import { Microphone } from './Microphone';
import { Progress } from './Progress';
import { Speaker } from './Speaker';

/** Long enough to forget the last notes, short enough to not get in the way. */
const CLEAN_UP_SECONDS = 5;
/** Quiet time after that tune, so it does not stick either. */
const CLEAN_SECONDS = 1;

export type Mode = 'hum' | 'pick';

/** Moments that every trainer has. */
export type SharedPhase = Data.TaggedEnum<{
  /** Waiting for the student to start. Browsers need that tap before they allow sound. */
  Intro: {};
  /** The browser is asking the student to allow the microphone. */
  MicOpening: {};
  MicTrouble: { readonly error: MicError };
  SoundTrouble: { readonly error: SoundFailed };
  /** Between two rounds, a tune plays to forget the last notes. */
  CleaningUp: { readonly progress: number };
  Finished: { readonly correct: number; readonly total: number; readonly stars: Stars };
}>;
const SharedPhase = Data.taggedEnum<SharedPhase>();

/** Events that every trainer understands. */
export type SharedEvent = Data.TaggedEnum<{
  Start: { readonly mode: Mode };
  ChangeMode: { readonly mode: Mode };
  /** Plays these pitches one after the other. */
  Listen: { readonly pitches: ReadonlyArray<number> };
  TryAgain: {};
  Next: {};
}>;
export const SharedEvent = Data.taggedEnum<SharedEvent>();

export interface SessionState {
  readonly mode: Mode;
  readonly index: number;
  readonly phase: { readonly _tag: string };
  /** The pitch that is sounding right now. */
  readonly playing: Option.Option<number>;
}

type Tagged = { readonly _tag: string };

const isOneOf = <Event extends Tagged, Tag extends Event['_tag']>(
  event: Event,
  tags: ReadonlyArray<Tag>
): event is Extract<Event, { readonly _tag: Tag }> => tags.some((tag) => tag === event._tag);

const isListen = (event: Tagged): event is Extract<SharedEvent, { _tag: 'Listen' }> =>
  event._tag === 'Listen';

/**
 * What the trainers share: the state the screen reads, the events it sends, the sound and
 * microphone around them, and the way from the first question to the stars. Everything stops when the scope closes.
 */
export const makeSession = <State extends SessionState, Event extends SharedEvent | Tagged>(
  initial: State
) =>
  Effect.gen(function* () {
    const speaker = yield* Speaker;
    const microphone = yield* Microphone;
    const progress = yield* Progress;

    const state = yield* SubscriptionRef.make<State>(initial);
    const events = yield* Queue.unbounded<Event>();
    // Kept on between questions, so browsers don't ask for permission every time.
    const mic = yield* RcRef.make({ acquire: microphone.open, idleTimeToLive: '30 seconds' });
    const sound = yield* FiberHandle.make<void>();

    const patch = (change: Partial<State>) =>
      SubscriptionRef.update(state, (s) => ({ ...s, ...change }));
    const show = (phase: State['phase'] | SharedPhase) =>
      SubscriptionRef.update(state, (s) => ({ ...s, phase }));
    const setPlaying = (playing: Option.Option<number>) =>
      SubscriptionRef.update(state, (s) => ({ ...s, playing }));

    /** Waits for one of these events and drops all others, such as a second tap on a button. */
    const waitFor = <Tag extends Event['_tag']>(...tags: ReadonlyArray<Tag>) =>
      Effect.gen(function* () {
        while (true) {
          const event = yield* Queue.take(events);
          if (isOneOf(event, tags)) return event;
        }
      });

    const play = (pitch: number, seconds?: number) =>
      setPlaying(Option.some(pitch)).pipe(
        Effect.andThen(speaker.play(pitch, seconds)),
        Effect.ensuring(setPlaying(Option.none()))
      );

    const hush = FiberHandle.clear(sound);

    /** Runs sound on the side. It cuts off whatever was still playing. */
    const aside = Effect.fnUntraced(function* (notes: Effect.Effect<void, SoundFailed>) {
      yield* hush;
      yield* notes.pipe(
        // The question itself reports broken sound. A lost replay only needs a note in the log.
        Effect.catchTag('SoundFailed', (error) => Effect.logWarning(error)),
        FiberHandle.run(sound)
      );
    });
    const playAside = (...pitches: ReadonlyArray<number>) =>
      aside(Effect.forEach(pitches, (pitch) => play(pitch), { discard: true }));

    /** Like `waitFor`, while the student can replay notes as often as they like. */
    const waitAndReplay = <Tag extends Event['_tag']>(...tags: ReadonlyArray<Tag>) =>
      Effect.gen(function* () {
        while (true) {
          const event = yield* Queue.take(events);
          if (isOneOf(event, tags)) return event;
          if (isListen(event)) yield* playAside(...event.pitches);
        }
      }).pipe(Effect.tap(() => hush));

    /** A quick start stays invisible. A slow one means there is a permission question to answer. */
    const openMic = Effect.raceFirst(
      RcRef.get(mic),
      Effect.sleep('300 millis').pipe(
        Effect.andThen(show(SharedPhase.MicOpening())),
        Effect.andThen(Effect.never)
      )
    );

    /** Plays a tune without the notes of the last round, where it can, so they don't linger. */
    const cleanUp = Effect.fnUntraced(
      function* (lastNotes: ReadonlyArray<number>) {
        let passed = 0;
        for (const { pitch, seconds } of yield* makeMelody(lastNotes, CLEAN_UP_SECONDS)) {
          yield* show(SharedPhase.CleaningUp({ progress: passed / CLEAN_UP_SECONDS }));
          yield* speaker.play(pitch, seconds);
          passed += seconds;
        }
        yield* show(SharedPhase.CleaningUp({ progress: 1 }));
        yield* Effect.sleep(`${CLEAN_SECONDS} seconds`);
      },
      // The next question reports broken sound, so this only moves on to it.
      Effect.catchTag('SoundFailed', (error) => Effect.logWarning(error))
    );

    /** Shows what broke. Gives back the student's choice: another try, or another mode. */
    const orTrouble = <A, R>(attempt: Effect.Effect<A, MicError | MicFailed | SoundFailed, R>) =>
      attempt.pipe(
        // A microphone that stopped never comes back, so the next try has to open a new one.
        Effect.tapErrorTag('MicFailed', () => RcRef.invalidate(mic)),
        Effect.catchTag(['MicBlocked', 'MicMissing', 'MicFailed'], (error) =>
          show(SharedPhase.MicTrouble({ error })).pipe(
            Effect.andThen(waitFor('TryAgain', 'ChangeMode'))
          )
        ),
        Effect.catchTag('SoundFailed', (error) =>
          show(SharedPhase.SoundTrouble({ error })).pipe(Effect.andThen(waitFor('TryAgain')))
        )
      );

    /** Asks every question, with clean ears before each new one, and saves the stars. */
    const askAll = Effect.fnUntraced(function* <Question>(
      level: { readonly id: string },
      questions: ReadonlyArray<Question>,
      /** The notes that the clean-up tune after a question stays away from. */
      notesOf: (question: Question) => ReadonlyArray<number>,
      /** True when the answer was right at once. */
      ask: (question: Question) => Effect.Effect<boolean>
    ) {
      let correct = 0;
      for (const [index, question] of questions.entries()) {
        yield* SubscriptionRef.update(state, (s) => ({ ...s, index }));
        const last = questions[index - 1];
        if (last) yield* cleanUp(notesOf(last));
        if (yield* ask(question)) correct++;
      }
      const stars = starsFor(correct, questions.length);
      if (stars > 0) yield* progress.finish(level, stars);
      yield* show(SharedPhase.Finished({ correct, total: questions.length, stars }));
    });

    return {
      speaker,
      state,
      events,
      patch,
      show,
      waitFor,
      waitAndReplay,
      play,
      aside,
      playAside,
      openMic,
      askAll,
      orTrouble,
    };
  });
