import { assert } from '@effect/vitest';
import { Effect, Layer, Queue, Ref, Schedule, type Scope, Stream, SubscriptionRef } from 'effect';
import { KeyValueStore } from 'effect/persistence';
import { TestClock } from 'effect/testing';

import type { Frame } from '@/core/pitch';
import { type MicError, MicFailed, SoundFailed } from '@/services/errors';
import { Microphone } from '@/services/Microphone';
import { Progress } from '@/services/Progress';
import type { SessionState } from '@/services/Session';
import { Speaker } from '@/services/Speaker';

import { hum } from './voice';

/** A lesson with a pretend singer, speaker and storage. Only the hardware is fake. */
export const setupWith = Effect.fnUntraced(function* <
  State extends SessionState,
  Event extends { readonly _tag: string },
>(
  make: Effect.Effect<
    {
      readonly state: SubscriptionRef.SubscriptionRef<State>;
      readonly events: Queue.Queue<Event>;
      readonly run: Effect.Effect<void>;
    },
    never,
    Microphone | Speaker | Progress | Scope.Scope
  >,
  options: {
    micError?: MicError;
    micAsks?: boolean;
    soundBreaks?: number;
    storage?: Record<string, string>;
  } = {}
) {
  const singing = yield* Ref.make<number | undefined>(undefined);
  const micError = yield* Ref.make(options.micError);
  const soundBreaks = yield* Ref.make(options.soundBreaks ?? 0);
  const played: Array<number> = [];
  let micOpens = 0;
  let micCloses = 0;
  let unplugged = 0;
  const unplug = () => (unplugged = micOpens);
  const cache = new Map<number, ReadonlyArray<Frame>>();
  const voiceAt = (pitch: number) => {
    const frames = cache.get(pitch) ?? hum(() => pitch, 1);
    cache.set(pitch, frames);
    return frames;
  };

  const FakeMicrophone = Layer.succeed(
    Microphone,
    Microphone.of({
      open: Effect.gen(function* () {
        const error = yield* Ref.get(micError);
        if (error) return yield* Effect.fail(error);
        if (options.micAsks) return yield* Effect.never;
        yield* Effect.acquireRelease(
          Effect.sync(() => void micOpens++),
          () => Effect.sync(() => void micCloses++)
        );
        let tick = 0;
        const plug = micOpens;
        const read = Effect.gen(function* () {
          if (plug <= unplugged) return yield* new MicFailed({ cause: 'unplugged' });
          const pitch = yield* Ref.get(singing);
          const at = (yield* Effect.clockWith((clock) => clock.currentTimeMillis)) / 1000;
          if (pitch === undefined)
            return { samples: new Float32Array(4096), sampleRate: 44100, at };
          const frames = voiceAt(pitch);
          return { ...frames[tick++ % frames.length]!, at };
        });
        return Stream.fromEffectSchedule(read, Schedule.spaced('50 millis'));
      }),
    })
  );
  const FakeSpeaker = Layer.succeed(
    Speaker,
    Speaker.of({
      play: Effect.fnUntraced(function* (pitch, seconds = 1) {
        if ((yield* Ref.getAndUpdate(soundBreaks, (n) => n - 1)) > 0) {
          return yield* new SoundFailed({ cause: 'no speaker' });
        }
        played.push(pitch);
        yield* Effect.sleep(`${seconds} seconds`);
      }),
    })
  );
  const FilledStorage = Layer.effect(
    KeyValueStore.KeyValueStore,
    Effect.gen(function* () {
      const kv = yield* KeyValueStore.KeyValueStore;
      for (const [key, value] of Object.entries(options.storage ?? {})) yield* kv.set(key, value);
      return kv;
    }).pipe(Effect.orDie)
  ).pipe(Layer.provide(KeyValueStore.layerMemory));
  const services = yield* Layer.build(
    Layer.mergeAll(FakeMicrophone, FakeSpeaker, Progress.layer).pipe(
      Layer.provideMerge(FilledStorage)
    )
  );
  const lesson = yield* make.pipe(Effect.provide(services));
  const fiber = yield* Effect.forkScoped(lesson.run);

  const phase = SubscriptionRef.get(lesson.state).pipe(Effect.map((s): State['phase'] => s.phase));
  const send = (event: Event) =>
    Queue.offer(lesson.events, event).pipe(Effect.andThen(TestClock.adjust('10 millis')));
  /** Lets time pass until this phase shows up. */
  const reach = Effect.fnUntraced(function* <Tag extends State['phase']['_tag']>(tag: Tag) {
    for (let i = 0; i < 800; i++) {
      const now = yield* phase;
      if (now._tag === tag) return now as Extract<State['phase'], { _tag: Tag }>;
      yield* TestClock.adjust('50 millis');
    }
    return assert.fail(`Never reached ${tag}, still in ${(yield* phase)._tag}`);
  });
  const sing = (pitch: number | undefined) => Ref.set(singing, pitch);
  const mic = () => ({ opens: micOpens, closes: micCloses });
  return {
    lesson,
    fiber,
    services,
    played,
    phase,
    send,
    reach,
    sing,
    mic,
    micError,
    unplug,
    breakSound: Ref.set(soundBreaks, 1),
  };
});
