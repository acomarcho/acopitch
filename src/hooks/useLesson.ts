import * as Cause from 'effect/Cause';
import * as Effect from 'effect/Effect';
import * as Exit from 'effect/Exit';
import * as Queue from 'effect/Queue';
import type * as Scope from 'effect/Scope';
import * as Stream from 'effect/Stream';
import * as SubscriptionRef from 'effect/SubscriptionRef';
import { useEffect, useRef, useState } from 'react';

import type { GuessEvent } from '@/services/GuessLesson';
import type { LessonEvent } from '@/services/Lesson';
import type { MemoryEvent } from '@/services/MemoryLesson';
import type { Microphone } from '@/services/Microphone';
import type { Progress } from '@/services/Progress';
import { runtime } from '@/services/runtime';
import type { SharedEvent } from '@/services/Session';
import type { Speaker } from '@/services/Speaker';

export type Send = (event: LessonEvent) => void;
export type SendMemory = (event: MemoryEvent) => void;
export type SendGuess = (event: GuessEvent) => void;
export type SendShared = (event: SharedEvent) => void;

interface Running<State, Event> {
  readonly state: SubscriptionRef.SubscriptionRef<State>;
  readonly events: Queue.Queue<Event>;
  readonly run: Effect.Effect<void>;
}

/**
 * Runs a lesson for as long as the screen is open. Leaving stops the sound and the microphone.
 * `make` is `makeLesson`, `makeMemoryLesson` or `makeGuessLesson`.
 */
export const useLesson = <Level, State, Event>(
  make: (
    level: Level
  ) => Effect.Effect<Running<State, Event>, never, Speaker | Microphone | Progress | Scope.Scope>,
  level: Level
): { state: State | undefined; send: (event: Event) => void } => {
  const [state, setState] = useState<State>();
  const [crash, setCrash] = useState<unknown>();
  const events = useRef<Queue.Enqueue<Event>>(undefined);

  useEffect(() => {
    const cancel = runtime.runCallback(
      Effect.gen(function* () {
        const lesson = yield* make(level);
        events.current = lesson.events;
        yield* SubscriptionRef.changes(lesson.state).pipe(
          Stream.runForEach((next) => Effect.sync(() => setState(() => next))),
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
  }, [make, level]);

  // A bug in the lesson goes to the error screen of the router instead of freezing the page.
  if (crash !== undefined) throw crash;

  return {
    state,
    send: (event) => void (events.current && Queue.offerUnsafe(events.current, event)),
  };
};
