import { assert, describe, it } from '@effect/vitest';
import { Effect, SubscriptionRef } from 'effect';

import { GUESS_LEVELS } from '@/core/guess';
import { LEVELS } from '@/core/levels';
import { STAGES } from '@/core/memory';
import { pitchOf } from '@/core/music';
import { GuessEvent, makeGuessLesson } from '@/services/GuessLesson';
import { LessonEvent, makeLesson } from '@/services/Lesson';
import { guessProgress, lessonProgress, memoryProgress } from '@/services/lessonProgress';
import { makeMemoryLesson, MemoryEvent } from '@/services/MemoryLesson';

import { setupWith } from './studio';

describe('the progress bar', () => {
  it.effect('waits after a miss in relative pitch, and fills at once when it is right', () =>
    Effect.gen(function* () {
      const t = yield* setupWith(makeLesson(LEVELS[0]!));
      const bar = SubscriptionRef.get(t.lesson.state).pipe(Effect.map(lessonProgress));
      const answer = Effect.fnUntraced(function* (right: boolean) {
        yield* t.reach('Picking');
        const { questions, index } = yield* SubscriptionRef.get(t.lesson.state);
        const { note, key, options } = questions[index]!;
        const pitch = options.find((option) => (option === pitchOf(note, key)) === right)!;
        yield* t.send(LessonEvent.Pick({ pitch }));
        yield* t.send(LessonEvent.Submit());
      });
      assert.strictEqual(yield* bar, 0);
      yield* t.send(LessonEvent.Start({ mode: 'pick' }));
      yield* answer(false);
      yield* t.send(LessonEvent.Guess({ direction: 'lower' }));
      yield* t.reach('Result');
      assert.strictEqual(yield* bar, 0);
      yield* t.send(LessonEvent.TryAgain());
      assert.strictEqual(yield* bar, 0);
      yield* answer(true);
      yield* t.reach('Result');
      assert.strictEqual(yield* bar, 1 / 5);
      yield* t.send(LessonEvent.Next());
      yield* answer(false);
      yield* t.send(LessonEvent.Guess({ direction: 'lower' }));
      yield* t.send(LessonEvent.Next());
      assert.strictEqual(yield* bar, 2 / 5);
    })
  );

  it.effect('waits after a miss in pitch memory, and fills at once when it is right', () =>
    Effect.gen(function* () {
      const t = yield* setupWith(makeMemoryLesson(STAGES[1]!));
      const bar = SubscriptionRef.get(t.lesson.state).pipe(Effect.map(memoryProgress));
      const answer = Effect.fnUntraced(function* (right: boolean) {
        yield* t.reach('Picking');
        const { rounds, index } = yield* SubscriptionRef.get(t.lesson.state);
        const { notes, options } = rounds[index]!;
        // A miss gets one of the two notes right, which is not enough.
        const other = options.find((option) => !notes.includes(option))!;
        for (const pitch of right ? notes : [notes[0]!, other]) {
          yield* t.send(MemoryEvent.Pick({ pitch }));
        }
        yield* t.send(MemoryEvent.Submit());
        yield* t.reach('Result');
      });
      assert.strictEqual(yield* bar, 0);
      yield* t.send(MemoryEvent.Start({ mode: 'pick' }));
      yield* answer(false);
      assert.strictEqual(yield* bar, 0);
      yield* t.send(MemoryEvent.TryAgain());
      assert.strictEqual(yield* bar, 0);
      yield* answer(true);
      assert.strictEqual(yield* bar, 1 / 5);
      yield* t.send(MemoryEvent.Next());
      yield* answer(false);
      yield* t.send(MemoryEvent.Next());
      assert.strictEqual(yield* bar, 2 / 5);
    })
  );

  it.effect('fills after a miss in perfect pitch, which has no second try', () =>
    Effect.gen(function* () {
      const t = yield* setupWith(makeGuessLesson(GUESS_LEVELS[0]!));
      const bar = SubscriptionRef.get(t.lesson.state).pipe(Effect.map(guessProgress));
      assert.strictEqual(yield* bar, 0);
      yield* t.send(GuessEvent.Start({ mode: 'pick' }));
      const { questions } = yield* SubscriptionRef.get(t.lesson.state);
      yield* t.send(GuessEvent.Answer({ pitch: questions[0]!.pitch - 2 }));
      yield* t.reach('Result');
      assert.strictEqual(yield* bar, 1 / 8);
      yield* t.send(GuessEvent.Next());
      assert.strictEqual(yield* bar, 1 / 8);
    })
  );
});
