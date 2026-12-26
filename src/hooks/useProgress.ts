import * as Effect from 'effect/Effect';
import * as Fiber from 'effect/Fiber';
import * as Stream from 'effect/Stream';
import * as SubscriptionRef from 'effect/SubscriptionRef';
import { useEffect, useState } from 'react';

import { Progress, type Save } from '@/services/Progress';
import { runtime } from '@/services/runtime';

/** The saved progress, kept up to date. Undefined for a moment while it loads. */
export const useProgress = (): Save | undefined => {
  const [save, setSave] = useState<Save>();
  useEffect(() => {
    const fiber = runtime.runFork(
      Effect.gen(function* () {
        const progress = yield* Progress;
        yield* SubscriptionRef.changes(progress.save).pipe(
          Stream.runForEach((next) => Effect.sync(() => setSave(next)))
        );
      })
    );
    return () => void runtime.runFork(Fiber.interrupt(fiber));
  }, []);
  return save;
};

export const setVoice = (voice: Save['voice']) =>
  runtime.runFork(Progress.use((progress) => progress.setVoice(voice)));
