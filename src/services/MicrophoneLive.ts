import * as Cause from 'effect/Cause';
import * as Effect from 'effect/Effect';
import * as Layer from 'effect/Layer';
import * as Queue from 'effect/Queue';
import * as Stream from 'effect/Stream';
import { AudioManager, AudioRecorder } from 'react-native-audio-api';

import type { Frame } from '@/core/pitch';

import { MicBlocked, MicFailed } from './errors';
import { Microphone } from './Microphone';

const SAMPLE_RATE = 22050;
const WINDOW = 2048;

const attempt = <A>(run: () => Promise<A>) =>
  Effect.tryPromise({ try: run, catch: (cause) => new MicFailed({ cause }) });

/** The recorder reports problems as values, so turn those into real failures. */
const orFail = (result: { readonly status: string; readonly message?: string }) =>
  result.status === 'success'
    ? Effect.void
    : Effect.fail(new MicFailed({ cause: result.message ?? 'The recorder did not start' }));

const askPermission = Effect.gen(function* () {
  const status = yield* attempt(() => AudioManager.requestRecordingPermissions());
  if (status !== 'Granted') return yield* new MicBlocked();
});

const frames = Stream.callback<Frame, MicFailed>(
  Effect.fnUntraced(function* (queue) {
    const recorder = yield* Effect.acquireRelease(
      Effect.sync(() => new AudioRecorder()),
      (recorder) =>
        Effect.promise(async () => {
          recorder.clearOnAudioReady();
          recorder.clearOnError();
          await recorder.stop();
        }).pipe(Effect.ignoreCause)
    );
    let heard = 0;
    recorder.onError((error) => {
      Queue.failCauseUnsafe(queue, Cause.fail(new MicFailed({ cause: error.message })));
    });
    yield* orFail(
      recorder.onAudioReady(
        { sampleRate: SAMPLE_RATE, bufferLength: WINDOW, channelCount: 1 },
        ({ buffer }) => {
          heard += buffer.length / buffer.sampleRate;
          const samples = Float32Array.from(buffer.getChannelData(0));
          Queue.offerUnsafe(queue, { samples, sampleRate: buffer.sampleRate, at: heard });
        }
      )
    );
    yield* orFail(yield* attempt(() => recorder.start()));
  }),
  // Old sound is useless, so a slow phone drops it instead of falling behind.
  { bufferSize: 4, strategy: 'sliding' }
);

export const MicrophoneLive = Layer.succeed(
  Microphone,
  Microphone.of({
    open: Effect.gen(function* () {
      yield* askPermission;
      yield* Effect.sync(() =>
        AudioManager.setSystemOptions({
          ios: { category: 'playAndRecord', options: ['defaultToSpeaker', 'allowBluetoothA2DP'] },
        })
      );
      return frames;
    }),
  })
);
