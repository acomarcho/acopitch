import * as Effect from 'effect/Effect';
import * as Layer from 'effect/Layer';
import { type AudioBuffer, AudioContext } from 'react-native-audio-api';

import { NOTE_SECONDS, type Recorded, recordingFor } from '@/core/piano';

import { SoundFailed } from './errors';
import { RECORDINGS } from './recordings';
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

    const loaded = new Map<Recorded, AudioBuffer>();

    /** Reads a recording once. A failed one is read again the next time. */
    const load = Effect.fnUntraced(function* (audio: AudioContext, recorded: Recorded) {
      const known = loaded.get(recorded);
      if (known) return known;
      const buffer = yield* Effect.tryPromise({
        try: () => audio.decodeAudioData(RECORDINGS[recorded]),
        catch: failed,
      }).pipe(
        Effect.timeoutOrElse({
          duration: '10 seconds',
          orElse: () => Effect.fail(failed('The piano did not load')),
        })
      );
      loaded.set(recorded, buffer);
      return buffer;
    });

    const start = (audio: AudioContext, buffer: AudioBuffer, speed: number) =>
      Effect.try({
        try: () => {
          const source = audio.createBufferSource();
          source.buffer = buffer;
          source.playbackRate.value = speed;
          source.connect(audio.destination);
          source.start();
          return source;
        },
        catch: failed,
      });

    const play = Effect.fn('Speaker.play')(function* (pitch: number) {
      const audio = yield* running;
      const { recorded, speed } = recordingFor(pitch);
      const buffer = yield* load(audio, recorded);
      yield* Effect.acquireRelease(start(audio, buffer, speed), (source) =>
        Effect.sync(() => {
          source.stop();
          source.disconnect();
        })
      );
      yield* Effect.sleep(`${NOTE_SECONDS / speed} seconds`);
    }, Effect.scoped);

    return Speaker.of({ play });
  })
);
