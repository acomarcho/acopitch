import { assert, describe, it } from '@effect/vitest';
import { Effect, Option, Random, SubscriptionRef } from 'effect';
import { TestClock } from 'effect/testing';

import { makeMelody, makeRounds, matchAnswers, STAGES, startHums, stepHums } from '@/core/memory';
import { isCorrect } from '@/core/music';
import { RECORDED } from '@/core/piano';
import { readPitch } from '@/core/pitch';
import { makeMemoryLesson, MemoryEvent } from '@/services/MemoryLesson';
import { Progress } from '@/services/Progress';

import { MicBlocked } from '@/services/errors';
import { setupWith } from './studio';
import { hum, type Melody } from './voice';

const seeds = Array.from({ length: 50 }, (_, i) => `s${i}`);
const pitchClass = (pitch: number) => pitch % 12;

describe('rounds of pitch memory', () => {
  it.effect('stay in the voice, and every note and option can be told apart', () =>
    Effect.forEach(seeds, (seed) =>
      Effect.gen(function* () {
        for (const stage of STAGES) {
          for (const [voice, lowest, highest] of [
            ['low', 43, 67],
            ['high', 53, 76],
          ] as const) {
            const rounds = yield* makeRounds(stage, voice);
            assert.lengthOf(rounds, stage.rounds);
            for (const { notes, options } of rounds) {
              assert.lengthOf(notes, stage.count);
              assert.lengthOf(new Set(options), stage.options);
              assert.includeMembers([...options], [...notes]);
              for (const pitch of options) assert.isTrue(pitch >= lowest && pitch <= highest);
              // Exactly the played notes are right, whichever ones are picked.
              for (const note of notes) {
                const others = notes.filter((other) => other !== note);
                assert.isFalse(
                  others.some((other) => isCorrect(matchAnswers([note], [other], 'hum')[0]!))
                );
              }
              const wrong = options.filter((option) => !notes.includes(option));
              for (const option of wrong) {
                assert.isFalse(notes.map(pitchClass).includes(pitchClass(option)));
              }
            }
          }
        }
      }).pipe(Random.withSeed(seed))
    )
  );
});

describe('the melody in between', () => {
  it.effect('lasts as long as asked, moves on every note and fits the piano', () =>
    Effect.forEach(seeds, (seed) =>
      Effect.gen(function* () {
        for (const seconds of [10, 5]) {
          for (const notes of [[50], [50, 57], [45, 50, 55]]) {
            const melody = yield* makeMelody(notes, seconds);
            assert.closeTo(
              melody.reduce((sum, note) => sum + note.seconds, 0),
              seconds,
              0.001
            );
            melody.forEach(({ pitch }, i) => {
              assert.notStrictEqual(pitch, melody[i - 1]?.pitch);
              assert.isTrue(pitch >= RECORDED[0] && pitch <= RECORDED.at(-1)!);
            });
            assert.isAtLeast(new Set(melody.map((note) => note.pitch)).size, 3);
            // With one or two notes to remember there is always a key without them.
            if (notes.length < 3) {
              const heard = melody.map((note) => pitchClass(note.pitch));
              assert.isFalse(notes.some((note) => heard.includes(pitchClass(note))));
            }
          }
        }
      }).pipe(Random.withSeed(seed))
    )
  );
});

describe('matching answers', () => {
  const right = (...args: Parameters<typeof matchAnswers>) => matchAnswers(...args).map(isCorrect);

  it('takes hums in any order and any octave', () => {
    assert.deepStrictEqual(right([50, 55, 59], [59.3, 38.2, 67], 'hum'), [true, true, true]);
  });
  it('never counts one hum for two notes', () => {
    assert.deepStrictEqual(right([50, 55], [50, 50.1], 'hum'), [true, false]);
  });
  it('gives the most right answers, not the smallest total miss', () => {
    // Pairing by distance alone would call both of these slightly wrong.
    assert.deepStrictEqual(right([50, 52], [52, 53.9], 'pick'), [false, true]);
  });
  it('shows how far a picked sound really was, without folding octaves', () => {
    assert.strictEqual(matchAnswers([50], [60], 'pick')[0]!.offset, 10);
  });
});

describe('humming several notes', () => {
  /** Runs a hum through the real pitch reader, and gives everything that got saved. */
  const listen = (melody: Melody, seconds: number) => {
    let hums = startHums([]);
    for (const frame of hum(melody, seconds)) [hums] = stepHums(hums, readPitch(frame));
    return hums.saved;
  };

  it('saves one after the other, with a breath in between', () => {
    const saved = listen((t) => (t < 3.6 ? 50 : t < 4.2 ? undefined : 55), 7.8);
    assert.lengthOf(saved, 2);
    assert.closeTo(saved[0]!, 50, 0.15);
    assert.closeTo(saved[1]!, 55, 0.15);
  });
  it('saves one long hum only once', () => {
    assert.lengthOf(
      listen(() => 50, 9),
      1
    );
  });
});

describe('a round of pitch memory', () => {
  const setup = (stage: number, options?: Parameters<typeof setupWith>[1]) =>
    Effect.gen(function* () {
      const t = yield* setupWith(makeMemoryLesson(STAGES[stage]!), options);
      const round = SubscriptionRef.get(t.lesson.state).pipe(Effect.map((s) => s.rounds[s.index]!));
      /** Hums one note until it is saved, then stops. */
      const humOne = Effect.fnUntraced(function* (pitch: number) {
        yield* t.sing(pitch);
        yield* TestClock.adjust('3300 millis');
        yield* t.sing(undefined);
        yield* TestClock.adjust('500 millis');
      });
      const progress = yield* Progress.pipe(Effect.provide(t.services));
      return { ...t, round, humOne, progress };
    });

  it.effect('hum three notes back in any order, for every round, and get three stars', () =>
    Effect.gen(function* () {
      const t = yield* setup(2);
      for (let i = 0; i < 5; i++) {
        yield* t.send(i === 0 ? MemoryEvent.Start({ mode: 'hum' }) : MemoryEvent.Next());
        yield* t.reach('Remember');
        // The first note is already playing.
        const before = t.played.length - 1;
        yield* t.reach('Distract');
        const { notes } = yield* t.round;
        assert.deepStrictEqual(t.played.slice(before, before + 3), [...notes]);
        yield* t.reach('Humming');
        for (const [n, note] of notes.toReversed().entries()) {
          assert.lengthOf((yield* t.reach('Humming')).saved, n);
          yield* t.humOne(note + 0.2);
        }
        const { takes } = yield* t.reach('Result');
        assert.isTrue(takes.every(isCorrect));
      }
      yield* t.send(MemoryEvent.Next());
      assert.deepInclude(yield* t.reach('Finished'), { correct: 5, total: 5, stars: 3 });
      assert.deepStrictEqual((yield* SubscriptionRef.get(t.progress.save)).stars, {
        'memory-3': 3,
      });
      assert.strictEqual(t.mic().opens, 1);
    })
  );

  it.effect('every note rings for 4 seconds, and 2 quiet seconds come before the melody', () =>
    Effect.gen(function* () {
      const t = yield* setup(1);
      yield* t.send(MemoryEvent.Start({ mode: 'pick' }));
      const heard: Array<string> = [];
      while ((yield* t.phase)._tag !== 'Distract') {
        const { at } = yield* t.reach('Remember');
        const { playing } = yield* SubscriptionRef.get(t.lesson.state);
        heard.push(Option.isSome(playing) ? `note ${at + 1}` : 'quiet');
        yield* TestClock.adjust('100 millis');
      }
      const seconds = (what: string) => heard.filter((one) => one === what).length / 10;
      assert.closeTo(seconds('note 1'), 4, 0.11);
      assert.closeTo(seconds('note 2'), 4, 0.11);
      assert.closeTo(seconds('quiet'), 2, 0.11);
    })
  );

  it.effect('the melody takes 10 seconds, or 5 after changing the setting', () =>
    Effect.gen(function* () {
      const t = yield* setup(0);
      const length = Effect.gen(function* () {
        yield* t.reach('Distract');
        let ticks = 0;
        for (; (yield* t.phase)._tag === 'Distract'; ticks++) yield* TestClock.adjust('100 millis');
        return ticks / 10;
      });
      yield* t.progress.setMelody(true);
      yield* t.send(MemoryEvent.Start({ mode: 'pick' }));
      assert.closeTo(yield* length, 10, 0.2);
      yield* t.progress.setMelodySeconds(5);
      for (const pitch of (yield* t.round).notes) yield* t.send(MemoryEvent.Pick({ pitch }));
      yield* t.send(MemoryEvent.Submit());
      yield* t.reach('Result');
      yield* t.send(MemoryEvent.Next());
      assert.closeTo(yield* length, 5, 0.2);
    })
  );

  it.effect('settings changed during a round wait for the next one', () =>
    Effect.gen(function* () {
      const t = yield* setup(0);
      const wait = Effect.gen(function* () {
        yield* t.reach('Distract');
        const before = t.played.length;
        let ticks = 0;
        for (; (yield* t.phase)._tag === 'Distract'; ticks++) yield* TestClock.adjust('100 millis');
        return { seconds: Math.round(ticks / 10), melody: t.played.length > before };
      });
      yield* t.progress.setMelody(true);
      yield* t.send(MemoryEvent.Start({ mode: 'pick' }));
      yield* t.reach('Remember');
      yield* t.progress.setMelodySeconds(5);
      yield* t.progress.setMelody(false);
      assert.deepStrictEqual(yield* wait, { seconds: 10, melody: true });

      const { options, notes } = yield* t.round;
      yield* t.send(MemoryEvent.Pick({ pitch: options.find((o) => !notes.includes(o))! }));
      yield* t.send(MemoryEvent.Submit());
      yield* t.reach('Result');
      yield* t.send(MemoryEvent.TryAgain());
      assert.deepStrictEqual(yield* wait, { seconds: 5, melody: false });
    })
  );

  it.effect('the melody only plays for students who turned it on', () =>
    Effect.gen(function* () {
      for (const [saved, plays] of [
        ['{"stars":{},"voice":"low"}', false],
        ['{"stars":{},"voice":"low","melody":true}', true],
      ] as const) {
        const t = yield* setup(0, { storage: { 'progress-v1': saved } });
        yield* t.send(MemoryEvent.Start({ mode: 'pick' }));
        yield* t.reach('Picking');
        assert.strictEqual(t.played.length > (yield* t.round).notes.length, plays);
      }
    })
  );

  it.effect('new students wait in silence, for just as long', () =>
    Effect.gen(function* () {
      const t = yield* setup(0);
      yield* t.progress.setMelodySeconds(5);
      yield* t.send(MemoryEvent.Start({ mode: 'pick' }));
      const left: Array<number> = [];
      yield* t.reach('Distract');
      for (let now = yield* t.phase; now._tag === 'Distract'; now = yield* t.phase) {
        left.push(now.secondsLeft);
        yield* TestClock.adjust('100 millis');
      }
      assert.closeTo(left.length / 10, 5, 0.2);
      assert.deepStrictEqual([...new Set(left)], [5, 4, 3, 2, 1]);
      assert.deepStrictEqual(t.played, [...(yield* t.round).notes]);
    })
  );

  it.effect('a wrong hum can be undone before the last one, and a miss can be tried again', () =>
    Effect.gen(function* () {
      const t = yield* setup(1);
      yield* t.send(MemoryEvent.Start({ mode: 'hum' }));
      yield* t.reach('Humming');
      const [first, second] = (yield* t.round).notes as [number, number];
      yield* t.humOne(first + 1);
      assert.lengthOf((yield* t.reach('Humming')).saved, 1);
      yield* t.send(MemoryEvent.Undo());
      assert.lengthOf((yield* t.reach('Humming')).saved, 0);
      yield* t.humOne(first);
      yield* t.humOne(second + 1);
      assert.deepStrictEqual((yield* t.reach('Result')).takes.map(isCorrect), [true, false]);

      const before = t.played.length;
      yield* t.send(MemoryEvent.TryAgain());
      yield* t.reach('Humming');
      assert.deepStrictEqual(t.played.slice(before, before + 2), [first, second]);
      yield* t.humOne(second);
      yield* t.humOne(first);
      assert.isTrue((yield* t.reach('Result')).takes.every(isCorrect));
    })
  );

  it.effect('picking needs every sound, and lets go of the oldest when there are too many', () =>
    Effect.gen(function* () {
      const t = yield* setup(1);
      yield* t.send(MemoryEvent.Start({ mode: 'pick' }));
      yield* t.reach('Picking');
      const { notes, options } = yield* t.round;
      const wrong = options.find((option) => !notes.includes(option))!;
      yield* t.send(MemoryEvent.Pick({ pitch: wrong }));
      yield* t.send(MemoryEvent.Submit());
      assert.deepStrictEqual((yield* t.reach('Picking')).picked, [wrong]);
      for (const pitch of notes) yield* t.send(MemoryEvent.Pick({ pitch }));
      assert.deepStrictEqual((yield* t.reach('Picking')).picked, [...notes]);
      yield* t.send(MemoryEvent.Pick({ pitch: notes[0]! }));
      assert.deepStrictEqual((yield* t.reach('Picking')).picked, [notes[1]!]);
      yield* t.send(MemoryEvent.Pick({ pitch: notes[0]! }));
      yield* t.send(MemoryEvent.Submit());
      assert.isTrue((yield* t.reach('Result')).takes.every(isCorrect));
      assert.strictEqual(t.mic().opens, 0);
    })
  );

  it.effect(
    'a tune without the last note cleans the ears before the next round, not before a retry',
    () =>
      Effect.gen(function* () {
        const t = yield* setup(0);
        yield* t.send(MemoryEvent.Start({ mode: 'pick' }));
        yield* t.reach('Picking');
        const { notes, options } = yield* t.round;
        yield* t.send(MemoryEvent.Pick({ pitch: options.find((o) => !notes.includes(o))! }));
        yield* t.send(MemoryEvent.Submit());
        yield* t.reach('Result');
        yield* t.send(MemoryEvent.TryAgain());
        assert.strictEqual((yield* t.phase)._tag, 'Remember');
        yield* t.reach('Picking');
        yield* t.send(MemoryEvent.Pick({ pitch: notes[0]! }));
        yield* t.send(MemoryEvent.Submit());
        yield* t.reach('Result');

        const before = t.played.length;
        yield* t.send(MemoryEvent.Next());
        let ticks = 0;
        for (; (yield* t.phase)._tag === 'CleaningUp'; ticks++)
          yield* TestClock.adjust('100 millis');
        assert.closeTo(ticks / 10, 6, 0.2);
        assert.strictEqual((yield* t.phase)._tag, 'Remember');
        const tune = t.played.slice(before, -1);
        assert.isAtLeast(tune.length, 6);
        assert.notInclude(tune.map(pitchClass), pitchClass(notes[0]!));
      })
  );

  it.effect('changing to picking while answering does not play the notes again', () =>
    Effect.gen(function* () {
      const t = yield* setup(0);
      yield* t.send(MemoryEvent.Start({ mode: 'hum' }));
      yield* t.reach('Humming');
      const before = t.played.length;
      yield* t.send(MemoryEvent.ChangeMode({ mode: 'pick' }));
      yield* t.reach('Picking');
      yield* t.send(MemoryEvent.ChangeMode({ mode: 'hum' }));
      yield* t.reach('Humming');
      assert.strictEqual(t.played.length, before);
      assert.isTrue(Option.isNone((yield* SubscriptionRef.get(t.lesson.state)).playing));
    })
  );

  it.effect('a blocked microphone is shown before any note plays, and picking still works', () =>
    Effect.gen(function* () {
      const t = yield* setup(0, { micError: new MicBlocked() });
      yield* t.send(MemoryEvent.Start({ mode: 'hum' }));
      yield* t.reach('MicTrouble');
      assert.lengthOf(t.played, 0);
      yield* t.send(MemoryEvent.ChangeMode({ mode: 'pick' }));
      yield* t.reach('Picking');
    })
  );
});
