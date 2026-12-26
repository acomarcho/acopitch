import * as Cause from 'effect/Cause';
import * as Effect from 'effect/Effect';
import * as Exit from 'effect/Exit';
import * as Queue from 'effect/Queue';
import * as Stream from 'effect/Stream';
import * as SubscriptionRef from 'effect/SubscriptionRef';
import { useEffect, useRef, useState } from 'react';

import type { Level } from '@/core/levels';
import { type LessonEvent, type LessonState, makeLesson } from '@/services/Lesson';
import { runtime } from '@/services/runtime';

export type Send = (event: LessonEvent) => void;

/** Runs a lesson for as long as the screen is open. Leaving stops the sound and the microphone. */
export const useLesson = (level: Level): { state: LessonState | undefined; send: Send } => {
  const [state, setState] = useState<LessonState>();
  const [crash, setCrash] = useState<unknown>();
  const events = useRef<Queue.Enqueue<LessonEvent>>(undefined);

  useEffect(() => {
    const cancel = runtime.runCallback(
      Effect.gen(function* () {
        const lesson = yield* makeLesson(level);
        events.current = lesson.events;
        yield* SubscriptionRef.changes(lesson.state).pipe(
          Stream.runForEach((next) => Effect.sync(() => setState(next))),
          Effect.forkScoped
        );
        yield* lesson.run;
        // Stay open so the last screen keeps showing.
        return yield* Effect.never;
      }).pipe(Effect.scoped),
      {
        onExit: (exit) => {
          if (Exit.isFailure(exit) && !Cause.hasInterruptsOnly(exit.cause)) {
            setCrash(Cause.squash(exit.cause));
          }
        },
      }
    );
    return () => cancel();
  }, [level]);

  // A bug in the lesson goes to the error screen of the router instead of freezing the page.
  if (crash !== undefined) throw crash;

  return {
    state,
    send: (event) => void (events.current && Queue.offerUnsafe(events.current, event)),
  };
};
