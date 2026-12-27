import { assert, describe, it } from '@effect/vitest';
import {
  Effect,
  Fiber,
  Layer,
  Option,
  Queue,
  Ref,
  Schedule,
  Stream,
  SubscriptionRef,
} from 'effect';
import { KeyValueStore } from 'effect/persistence';
import { TestClock } from 'effect/testing';

import { LEVELS } from '@/core/levels';
import { pitchOf, SCALE } from '@/core/music';
import type { Frame } from '@/core/pitch';
import { MicBlocked, type MicError, MicFailed, SoundFailed } from '@/services/errors';
import { LessonEvent, makeLesson, type Phase } from '@/services/Lesson';
import { Microphone } from '@/services/Microphone';
import { Progress } from '@/services/Progress';
import { Speaker } from '@/services/Speaker';

import { hum } from './voice';

const MI = LEVELS[0]!;

/** A lesson with a pretend singer, speaker and storage. Only the hardware is fake. */
const setup = Effect.fnUntraced(function* (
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
      play: Effect.fnUntraced(function* (pitch) {
        if ((yield* Ref.getAndUpdate(soundBreaks, (n) => n - 1)) > 0) {
          return yield* new SoundFailed({ cause: 'no speaker' });
        }
        played.push(pitch);
        yield* Effect.sleep('1 second');
      }),
    })
  );
  const services = yield* Layer.build(
    Layer.mergeAll(FakeMicrophone, FakeSpeaker, Progress.layer).pipe(
      Layer.provideMerge(KeyValueStore.layerMemory)
    )
  );
  const lesson = yield* makeLesson(MI).pipe(Effect.provide(services));
  const fiber = yield* Effect.forkScoped(lesson.run);

  const phase = SubscriptionRef.get(lesson.state).pipe(Effect.map((s) => s.phase));
  const question = SubscriptionRef.get(lesson.state).pipe(Effect.map((s) => s.questions[s.index]!));
  const send = (event: LessonEvent) =>
    Queue.offer(lesson.events, event).pipe(Effect.andThen(TestClock.adjust('10 millis')));
  /** Lets time pass until this phase shows up. */
  const reach = Effect.fnUntraced(function* <Tag extends Phase['_tag']>(tag: Tag) {
    for (let i = 0; i < 200; i++) {
      const now = yield* phase;
      if (now._tag === tag) return now as Extract<Phase, { _tag: Tag }>;
      yield* TestClock.adjust('50 millis');
    }
    return assert.fail(`Never reached ${tag}, still in ${(yield* phase)._tag}`);
  });
  const sing = (pitch: number | undefined) => Ref.set(singing, pitch);
  const target = question.pipe(Effect.map((q) => pitchOf(q.note, q.key)));
  const mic = () => ({ opens: micOpens, closes: micCloses });
  return {
    lesson,
    fiber,
    services,
    played,
    phase,
    question,
    target,
    send,
    reach,
    sing,
    mic,
    micError,
    unplug,
  };
});

const start = LessonEvent.Start({ mode: 'hum' });
const next = LessonEvent.Next();

describe('a lesson', () => {
  it.effect('hum every note right, get three stars and save them', () =>
    Effect.gen(function* () {
      const t = yield* setup();
      yield* t.send(start);
      for (let i = 0; i < MI.questions; i++) {
        yield* t.reach('Humming');
        assert.strictEqual(t.played.at(-1), (yield* t.question).key);
        yield* t.sing((yield* t.target) + 0.2);
        const { take } = yield* t.reach('Result');
        assert.closeTo(take.offset, 0.2, 0.1);
        yield* t.sing(undefined);
        yield* t.send(next);
      }
      const done = yield* t.reach('Finished');
      assert.deepInclude(done, { correct: 5, total: 5, stars: 3 });
      yield* Fiber.join(t.fiber);
      const progress = yield* Progress.pipe(Effect.provide(t.services));
      assert.deepStrictEqual((yield* SubscriptionRef.get(progress.save)).stars, { mi: 3 });
      const stored = yield* KeyValueStore.KeyValueStore.use((kv) => kv.get('progress-v1')).pipe(
        Effect.provide(t.services)
      );
      assert.deepStrictEqual(JSON.parse(stored!), { stars: { mi: 3 }, voice: 'low' });
      assert.strictEqual(t.mic().opens, 1);
    })
  );

  it.effect('a wrong hum asks for the direction first, then allows another try', () =>
    Effect.gen(function* () {
      const t = yield* setup();
      yield* t.send(start);
      yield* t.reach('Humming');
      const target = yield* t.target;
      yield* t.sing(target - 2);
      const { take } = yield* t.reach('Comparing');
      assert.closeTo(take.offset, -2, 0.1);
      yield* t.sing(undefined);
      yield* TestClock.adjust('3 seconds');
      assert.closeTo(t.played.at(-2)!, target - 2, 0.1);
      assert.strictEqual(t.played.at(-1), target);

      yield* t.send(next);
      assert.strictEqual((yield* t.phase)._tag, 'Comparing');
      yield* t.send(LessonEvent.Guess({ direction: 'higher' }));
      const result = yield* t.reach('Result');
      assert.deepStrictEqual(result.guess, Option.some('higher' as const));

      yield* t.send(LessonEvent.TryAgain());
      yield* t.reach('Humming');
      yield* t.sing(target);
      assert.closeTo((yield* t.reach('Result')).take.offset, 0, 0.1);
      yield* t.send(next);
      assert.strictEqual((yield* SubscriptionRef.get(t.lesson.state)).index, 1);
    })
  );

  it.effect('failing most notes gives no stars and saves nothing', () =>
    Effect.gen(function* () {
      const t = yield* setup();
      yield* t.send(LessonEvent.Start({ mode: 'pick' }));
      for (let i = 0; i < MI.questions; i++) {
        yield* t.reach('Picking');
        const target = yield* t.target;
        const { options } = yield* t.question;
        yield* t.send(LessonEvent.Submit());
        assert.strictEqual((yield* t.phase)._tag, 'Picking');
        yield* t.send(LessonEvent.Pick({ pitch: options.find((o) => o !== target)! }));
        yield* t.send(LessonEvent.Submit());
        yield* t.reach('Comparing');
        yield* t.send(LessonEvent.Guess({ direction: 'lower' }));
        yield* t.send(next);
      }
      assert.deepInclude(yield* t.reach('Finished'), { correct: 0, stars: 0 });
      const progress = yield* Progress.pipe(Effect.provide(t.services));
      assert.deepStrictEqual((yield* SubscriptionRef.get(progress.save)).stars, {});
      assert.strictEqual(t.mic().opens, 0);
    })
  );

  it.effect('a blocked microphone can be retried, or swapped for picking', () =>
    Effect.gen(function* () {
      const t = yield* setup({ micError: new MicBlocked() });
      yield* t.send(start);
      assert.strictEqual((yield* t.reach('MicTrouble')).error._tag, 'MicBlocked');
      yield* t.send(LessonEvent.TryAgain());
      yield* t.reach('MicTrouble');
      yield* t.send(LessonEvent.ChangeMode({ mode: 'pick' }));
      yield* t.reach('Picking');
      yield* Ref.set(t.micError, undefined);
      yield* t.send(LessonEvent.ChangeMode({ mode: 'hum' }));
      yield* t.reach('Humming');
      assert.strictEqual(t.mic().opens, 1);
    })
  );

  it.effect('an unplugged microphone works again after plugging it back in', () =>
    Effect.gen(function* () {
      const t = yield* setup();
      yield* t.send(start);
      yield* t.reach('Humming');
      t.unplug();
      assert.strictEqual((yield* t.reach('MicTrouble')).error._tag, 'MicFailed');
      yield* t.send(LessonEvent.TryAgain());
      yield* t.reach('Humming');
      yield* t.sing(yield* t.target);
      yield* t.reach('Result');
      assert.strictEqual(t.mic().opens, 2);
    })
  );

  it.effect('an unanswered permission question does not block picking', () =>
    Effect.gen(function* () {
      const t = yield* setup({ micAsks: true });
      yield* t.send(start);
      yield* t.reach('MicOpening');
      yield* t.send(LessonEvent.ChangeMode({ mode: 'pick' }));
      yield* t.reach('Picking');
    })
  );

  it.effect('broken sound is shown and can be retried', () =>
    Effect.gen(function* () {
      const t = yield* setup({ soundBreaks: 1 });
      yield* t.send(start);
      yield* t.reach('SoundTrouble');
      yield* t.send(LessonEvent.TryAgain());
      yield* t.reach('Humming');
    })
  );

  it.effect('shows the live pitch, also before the note is steady', () =>
    Effect.gen(function* () {
      const t = yield* setup();
      yield* t.send(start);
      assert.isTrue(Option.isNone((yield* t.reach('Humming')).pitch));
      for (const off of [-3, 2]) {
        yield* t.sing((yield* t.target) + off);
        yield* TestClock.adjust('400 millis');
        const { pitch } = yield* t.reach('Humming');
        assert.closeTo(Option.getOrThrow(pitch), (yield* t.target) + off, 0.4);
      }
      yield* t.sing(undefined);
      yield* TestClock.adjust('400 millis');
      assert.isTrue(Option.isNone((yield* t.reach('Humming')).pitch));
    })
  );

  it.effect('plays the scale without listening to it, then DO, then listens', () =>
    Effect.gen(function* () {
      const t = yield* setup();
      yield* t.send(start);
      yield* t.reach('Humming');
      const { key } = yield* t.question;
      const before = t.played.length;
      // Whatever the microphone hears during the scale must not count.
      yield* t.sing(key);
      yield* t.send(LessonEvent.PlayScale());
      const lit: Array<string> = [];
      for (let i = 0; i < SCALE.length; i++) {
        const now = yield* SubscriptionRef.get(t.lesson.state);
        assert.strictEqual(now.phase._tag, 'Cue');
        lit.push(Option.getOrThrow(now.scaleNote));
        yield* TestClock.adjust('1 second');
      }
      assert.deepStrictEqual(lit, [...SCALE]);
      yield* t.sing(undefined);
      yield* t.reach('Humming');
      assert.deepStrictEqual(t.played.slice(before), [...SCALE.map((n) => pitchOf(n, key)), key]);
      assert.isTrue(Option.isNone((yield* SubscriptionRef.get(t.lesson.state)).scaleNote));
      yield* t.sing(yield* t.target);
      yield* t.reach('Result');
    })
  );

  it.effect('the scale can be cut short, and keeps the picked sound', () =>
    Effect.gen(function* () {
      const t = yield* setup();
      yield* t.send(start);
      yield* t.reach('Humming');
      yield* t.send(LessonEvent.PlayScale());
      yield* TestClock.adjust('2 seconds');
      yield* t.send(LessonEvent.ChangeMode({ mode: 'pick' }));
      assert.isTrue(Option.isNone((yield* SubscriptionRef.get(t.lesson.state)).scaleNote));
      yield* t.reach('Picking');
      const pitch = yield* t.target;
      yield* t.send(LessonEvent.Pick({ pitch }));
      yield* t.send(LessonEvent.PlayScale());
      yield* TestClock.adjust('1 second');
      const now = yield* SubscriptionRef.get(t.lesson.state);
      assert.deepStrictEqual(now.scaleNote, Option.some('RE' as const));
      assert.deepStrictEqual((yield* t.reach('Picking')).picked, Option.some(pitch));
      yield* t.send(LessonEvent.Submit());
      yield* t.reach('Result');
      assert.isTrue(Option.isNone((yield* SubscriptionRef.get(t.lesson.state)).scaleNote));
    })
  );

  it.effect('replaying DO starts the hold over', () =>
    Effect.gen(function* () {
      const t = yield* setup();
      yield* t.send(start);
      yield* t.reach('Humming');
      yield* t.sing(yield* t.target);
      yield* TestClock.adjust('2 seconds');
      const { key } = yield* t.question;
      yield* t.send(LessonEvent.Listen({ pitches: [key] }));
      assert.strictEqual((yield* t.phase)._tag, 'Cue');
      assert.isBelow((yield* t.reach('Humming')).progress, 0.1);
    })
  );
});

describe('leaving a lesson', () => {
  it.effect('turns the microphone off', () =>
    Effect.gen(function* () {
      const mic = yield* Effect.scoped(
        Effect.gen(function* () {
          const t = yield* setup();
          yield* t.send(start);
          yield* t.reach('Humming');
          return t.mic;
        })
      );
      assert.deepStrictEqual(mic(), { opens: 1, closes: 1 });
    })
  );
});

describe('saved progress', () => {
  const load = (stored: string) =>
    Effect.gen(function* () {
      yield* KeyValueStore.KeyValueStore.use((kv) => kv.set('progress-v1', stored));
      const progress = yield* Effect.provide(Progress, Progress.layer);
      yield* progress.finish(MI, 1);
      return yield* SubscriptionRef.get(progress.save);
    }).pipe(Effect.provide(KeyValueStore.layerMemory));

  it.effect('keeps the best stars', () =>
    Effect.gen(function* () {
      const save = yield* load('{"stars":{"mi":3},"voice":"high"}');
      assert.deepStrictEqual(save, { stars: { mi: 3 }, voice: 'high' });
    })
  );

  it.effect('remembers the helper, and opens saves from before it existed', () =>
    Effect.gen(function* () {
      yield* KeyValueStore.KeyValueStore.use((kv) =>
        kv.set('progress-v1', '{"stars":{"mi":2},"voice":"high"}')
      );
      const first = yield* Effect.provide(Progress, Progress.layer);
      yield* first.setHelper(true);
      const second = yield* Effect.provide(Progress, Progress.layer);
      const save = yield* SubscriptionRef.get(second.save);
      assert.deepStrictEqual(save, { stars: { mi: 2 }, voice: 'high', helper: true });
    }).pipe(Effect.provide(KeyValueStore.layerMemory))
  );

  it.effect('starts fresh when the save is broken', () =>
    Effect.gen(function* () {
      for (const broken of ['not json', '{"stars":{"mi":9},"voice":"low"}', '{}']) {
        assert.deepStrictEqual((yield* load(broken)).stars, { mi: 1 });
      }
    })
  );
});
