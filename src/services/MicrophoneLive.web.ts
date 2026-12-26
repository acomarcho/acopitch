import * as Effect from 'effect/Effect';
import * as Layer from 'effect/Layer';
import * as Schedule from 'effect/Schedule';
import * as Stream from 'effect/Stream';

import { MicBlocked, type MicError, MicFailed, MicMissing } from './errors';
import { Microphone } from './Microphone';

const WINDOW = 4096;

const toMicError = (cause: unknown): MicError => {
  const name = cause instanceof DOMException ? cause.name : '';
  if (name === 'NotAllowedError') return new MicBlocked();
  if (name === 'NotFoundError') return new MicMissing();
  return new MicFailed({ cause });
};

const turnOff = (media: MediaStream) => media.getTracks().forEach((track) => track.stop());

const openStream = Effect.acquireRelease(
  Effect.suspend(() =>
    // Browsers hide the microphone from pages that are not served over https.
    navigator.mediaDevices === undefined
      ? Effect.fail(new MicMissing())
      : Effect.tryPromise({
          // These clean-ups are made for speech and bend the pitch of a hum.
          try: async (signal) => {
            const media = await navigator.mediaDevices.getUserMedia({
              audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
            });
            // The student moved on before answering the browser.
            if (signal.aborted) turnOff(media);
            return media;
          },
          catch: toMicError,
        })
  ),
  (media) => Effect.sync(() => turnOff(media)),
  { interruptible: true }
);

const failed = (cause: unknown) => new MicFailed({ cause });

const openContext = Effect.acquireRelease(
  Effect.try({ try: () => new AudioContext(), catch: failed }),
  (context) => Effect.promise(() => context.close()).pipe(Effect.ignoreCause)
);

const open = Effect.gen(function* () {
  const media = yield* openStream;
  const context = yield* openContext;
  const analyser = yield* Effect.try({
    try: () => {
      const node = context.createAnalyser();
      node.fftSize = WINDOW;
      context.createMediaStreamSource(media).connect(node);
      return node;
    },
    catch: failed,
  });
  yield* Effect.tryPromise({ try: () => context.resume(), catch: failed });

  const read = Effect.suspend(() => {
    if (media.getAudioTracks().every((track) => track.readyState === 'ended')) {
      return Effect.fail(failed('The microphone was unplugged'));
    }
    const samples = new Float32Array(WINDOW);
    analyser.getFloatTimeDomainData(samples);
    return Effect.succeed({ samples, sampleRate: context.sampleRate, at: context.currentTime });
  });
  return Stream.fromEffectSchedule(read, Schedule.spaced('50 millis'));
});

export const MicrophoneLive = Layer.succeed(Microphone, Microphone.of({ open }));
