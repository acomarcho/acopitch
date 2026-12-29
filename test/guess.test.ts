import { assert, describe, it } from '@effect/vitest';
import { Effect, Option, Random, SubscriptionRef } from 'effect';

import {
  GUESS_LEVELS,
  type GuessLevel,
  type GuessQuestion,
  homeOf,
  inOctaveOf,
  makeGuessQuestions,
  nameOf,
  NOTE_NAMES,
  OCTAVES,
} from '@/core/guess';
import { LEVELS } from '@/core/levels';
import { STAGES } from '@/core/memory';
import { RECORDED } from '@/core/piano';
import { GuessEvent, makeGuessLesson } from '@/services/GuessLesson';
import { Progress } from '@/services/Progress';

import { setupWith } from './studio';

const seeds = Array.from({ length: 20 }, (_, i) => `s${i}`);
const levelCalled = (id: string): GuessLevel => GUESS_LEVELS.find((level) => level.id === id)!;

describe('the levels of the guessing trainer', () => {
  it('never share an id with another level, or one would unlock the other', () => {
    const ids = [...GUESS_LEVELS, ...LEVELS, ...STAGES].map((level) => level.id);
    assert.lengthOf(new Set(ids), ids.length);
  });

  it('compare with middle C wherever the level reaches it', () => {
    const homes = ['guess-low-3', 'guess-low-check', 'guess-high-3', 'guess-all-any'].map((id) =>
      homeOf(levelCalled(id))
    );
    assert.deepEqual(homes, [48, 60, 72, 60]);
  });

  it('start with C and D, and add one note at a time until all 12', () => {
    const meeting = GUESS_LEVELS.filter((level) => level.introduces !== undefined);
    assert.deepEqual(
      meeting.map((level) => level.title),
      ['D', 'E', 'F', 'G', 'A', 'B', 'D♭', 'E♭', 'G♭', 'A♭', 'B♭']
    );
    meeting.forEach((level, i) => assert.lengthOf(level.notes, i + 2));
  });
});

describe('guessing questions', () => {
  it.effect('only use notes of the level, on the recorded piano', () =>
    Effect.forEach(seeds, (seed) =>
      Effect.gen(function* () {
        for (const level of GUESS_LEVELS) {
          const questions = yield* makeGuessQuestions(level);
          assert.lengthOf(questions, level.questions);
          const allowed = level.octaves.flatMap((o) => level.notes.map((n) => OCTAVES[o] + n));
          const sounds = questions.flatMap(({ pitch, options }) => [pitch, ...options]);
          assert.includeMembers(allowed, sounds);
          assert.isAtLeast(Math.min(...sounds), RECORDED[0]);
          assert.isAtMost(Math.max(...sounds), RECORDED.at(-1)!);
          for (const { kind, pitch, options } of questions) {
            if (kind === 'name') {
              assert.isEmpty(options);
            } else {
              // Exactly one of the sounds has the asked name.
              assert.lengthOf(options, Math.min(4, level.notes.length));
              assert.lengthOf(new Set(options.map(nameOf)), options.length);
              assert.include(options, pitch);
            }
          }
          const asked = questions.map((question) => nameOf(question.pitch));
          assert.isTrue(questions.some((question) => question.kind === 'find'));
          if (level.checkpoint) assert.lengthOf(new Set(asked), level.notes.length);
          if (level.introduces !== undefined) {
            assert.strictEqual(asked[0], level.introduces);
            assert.lengthOf(
              asked.filter((name) => name === level.introduces),
              level.questions / 2
            );
          }
        }
      }).pipe(Random.withSeed(seed))
    )
  );
});

const D = levelCalled('guess-middle-2');

/** Answers like the screen does: a name in the octave that is playing, or one of the sounds. */
const wrongFor = (level: GuessLevel, { kind, pitch, options }: GuessQuestion): number =>
  kind === 'find'
    ? options.find((option) => option !== pitch)!
    : inOctaveOf(
        pitch,
        level.notes.find((name) => name !== nameOf(pitch))!
      );

const play = Effect.fnUntraced(function* (level: GuessLevel, mistakes: number) {
  const studio = yield* setupWith(makeGuessLesson(level));
  const { lesson, send, reach } = studio;
  yield* send(GuessEvent.Start({ mode: 'pick' }));
  const { questions } = yield* SubscriptionRef.get(lesson.state);
  for (const [i, question] of questions.entries()) {
    yield* reach('Guessing');
    const answer = i < mistakes ? wrongFor(level, question) : question.pitch;
    if (question.kind === 'find') yield* send(GuessEvent.Pick({ pitch: answer }));
    yield* send(GuessEvent.Answer({ pitch: answer }));
    yield* reach('Result');
    yield* send(GuessEvent.Next());
    if (i < questions.length - 1) assert.strictEqual((yield* studio.phase)._tag, 'CleaningUp');
  }
  const finished = yield* reach('Finished');
  const progress = yield* Effect.provide(Progress, studio.services);
  const { stars } = yield* SubscriptionRef.get(progress.save);
  return { finished, stars, studio };
});

describe('a guessing lesson', () => {
  it.effect('gives 3 stars for all right, saves them and never opens the microphone', () =>
    Effect.gen(function* () {
      const { finished, stars, studio } = yield* play(D, 0);
      assert.deepInclude(finished, { correct: 8, total: 8, stars: 3 });
      assert.deepEqual(stars, { [D.id]: 3 });
      assert.strictEqual(studio.mic().opens, 0);
    })
  );

  it.effect('counts mistakes, and saves nothing below half', () =>
    Effect.gen(function* () {
      const close = yield* play(D, 4);
      assert.deepInclude(close.finished, { correct: 4, stars: 1 });
      const failed = yield* play(D, 5);
      assert.deepInclude(failed.finished, { correct: 3, stars: 0 });
      assert.deepEqual(failed.stars, {});
    })
  );

  it.effect('plays the note at once, again on request, and takes an answer during it', () =>
    Effect.gen(function* () {
      const { lesson, played, send, reach } = yield* setupWith(makeGuessLesson(D));
      yield* send(GuessEvent.Start({ mode: 'pick' }));
      const question = (yield* SubscriptionRef.get(lesson.state)).questions[0]!;
      assert.strictEqual(NOTE_NAMES[nameOf(question.pitch)], 'D');
      assert.deepEqual(played, [62]);
      yield* send(GuessEvent.Listen({ pitches: [60] }));
      yield* send(GuessEvent.Listen({ pitches: [62] }));
      assert.deepEqual(played, [62, 60, 62]);
      yield* send(GuessEvent.Answer({ pitch: 60 }));
      const { take } = yield* reach('Result');
      assert.deepEqual(take, { pitch: 60, target: 62, offset: -2 });
      // The wrong note first, then the right one.
      yield* send(GuessEvent.Listen({ pitches: [62] }));
      assert.deepEqual(played, [62, 60, 62, 60, 62]);
    })
  );

  it.effect('keeps the picked sound while listening to C', () =>
    Effect.gen(function* () {
      const { lesson, played, send, reach } = yield* setupWith(makeGuessLesson(D));
      yield* send(GuessEvent.Start({ mode: 'pick' }));
      const { questions } = yield* SubscriptionRef.get(lesson.state);
      for (const question of questions.slice(0, 3)) {
        yield* reach('Guessing');
        yield* send(GuessEvent.Answer({ pitch: question.pitch }));
        yield* reach('Result');
        yield* send(GuessEvent.Next());
      }
      yield* reach('Guessing');
      assert.strictEqual(questions[3]!.kind, 'find');
      const before = played.length;
      yield* send(GuessEvent.Pick({ pitch: 62 }));
      yield* send(GuessEvent.Listen({ pitches: [60] }));
      assert.deepEqual(played.slice(before), [62, 60]);
      assert.deepEqual((yield* reach('Guessing')).picked, Option.some(62));
    })
  );

  it.effect('says so when the sound breaks, and asks the same question again', () =>
    Effect.gen(function* () {
      const { lesson, played, send, reach } = yield* setupWith(makeGuessLesson(D), {
        soundBreaks: 1,
      });
      yield* send(GuessEvent.Start({ mode: 'pick' }));
      yield* reach('SoundTrouble');
      yield* send(GuessEvent.TryAgain());
      yield* reach('Guessing');
      assert.deepEqual(played, [62]);
      assert.strictEqual((yield* SubscriptionRef.get(lesson.state)).index, 0);
    })
  );
});
