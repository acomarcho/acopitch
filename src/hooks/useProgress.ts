import * as Effect from 'effect/Effect';
import * as Stream from 'effect/Stream';
import * as SubscriptionRef from 'effect/SubscriptionRef';
import { useEffect, useState } from 'react';

import type { MelodySeconds } from '@/core/memory';
import { Progress, type Save } from '@/services/Progress';
import { runtime } from '@/services/runtime';

/** The saved progress, kept up to date. Undefined for a moment while it loads. */
export const useProgress = (): Save | undefined => {
  const [save, setSave] = useState<Save>();
  useEffect(() => {
    const cancel = runtime.runCallback(
      Effect.gen(function* () {
        const progress = yield* Progress;
        yield* SubscriptionRef.changes(progress.save).pipe(
          Stream.runForEach((next) => Effect.sync(() => setSave(next)))
        );
      })
    );
    return () => cancel();
  }, []);
  return save;
};

export const setVoice = (voice: Save['voice']) =>
  runtime.runFork(Progress.use((progress) => progress.setVoice(voice)));

export const setHelper = (helper: boolean) =>
  runtime.runFork(Progress.use((progress) => progress.setHelper(helper)));

export const setMelodySeconds = (seconds: MelodySeconds) =>
  runtime.runFork(Progress.use((progress) => progress.setMelodySeconds(seconds)));

export const setMelody = (melody: boolean) =>
  runtime.runFork(Progress.use((progress) => progress.setMelody(melody)));
