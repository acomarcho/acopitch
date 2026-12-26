import * as Effect from 'effect/Effect';
import * as Layer from 'effect/Layer';
import { AudioContext } from 'react-native-audio-api';

import { NOTE_SECONDS, renderNote } from '@/core/synth';

import { SoundFailed } from './errors';
import { Speaker } from './Speaker';

const failed = (cause: unknown) => new SoundFailed({ cause });

/** Works the same everywhere: the phone library copies the Web Audio API of browsers. */
export const SpeakerLive = Layer.effect(
  Speaker,
  Effect.sync(() => {
    let shared: AudioContext | undefined;

    /** Browsers only start sound after a tap, so this happens at the first note. */
    const running = Effect.gen(function* () {
      const audio = yield* Effect.try({
        try: () => (shared ??= new AudioContext()),
        catch: failed,
      });
      if (audio.state !== 'running') {
        yield* Effect.tryPromise({ try: () => audio.resume(), catch: failed });
      }
      return audio;
    }).pipe(
      Effect.timeoutOrElse({
        duration: '3 seconds',
        orElse: () => Effect.fail(failed('The device did not start its sound')),
      })
    );

    const start = (audio: AudioContext, pitch: number) =>
      Effect.try({
        try: () => {
          const samples = renderNote(pitch, audio.sampleRate);
          const buffer = audio.createBuffer(1, samples.length, audio.sampleRate);
          buffer.copyToChannel(samples, 0);
          const source = audio.createBufferSource();
          source.buffer = buffer;
          source.connect(audio.destination);
          source.start();
          return source;
        },
        catch: failed,
      });

    const play = Effect.fn('Speaker.play')(function* (pitch: number) {
      const audio = yield* running;
      yield* Effect.acquireRelease(start(audio, pitch), (source) =>
        Effect.sync(() => {
          source.stop();
          source.disconnect();
        })
      );
      yield* Effect.sleep(`${NOTE_SECONDS} seconds`);
    }, Effect.scoped);

    return Speaker.of({ play });
  })
);
