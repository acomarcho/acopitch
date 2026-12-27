import * as Effect from 'effect/Effect';
import * as Layer from 'effect/Layer';
import { type AudioBuffer, AudioContext } from 'react-native-audio-api';

import { LONGEST_SECONDS, NOTE_SECONDS, type Recorded, recordingFor } from '@/core/piano';

import { SoundFailed } from './errors';
import { RECORDINGS } from './recordings';
import { Speaker } from './Speaker';

/** The fade at the end of a note. Short notes get a short one, but a sudden stop would click. */
const fadeFor = (seconds: number) => Math.min(0.5, Math.max(0.12, seconds / 3));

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

    const start = (audio: AudioContext, buffer: AudioBuffer, speed: number, seconds: number) =>
      Effect.try({
        try: () => {
          const source = audio.createBufferSource();
          source.buffer = buffer;
          source.playbackRate.value = speed;
          const volume = audio.createGain();
          const end = audio.currentTime + seconds;
          volume.gain.setValueAtTime(1, end - fadeFor(seconds));
          volume.gain.linearRampToValueAtTime(0, end);
          source.connect(volume);
          volume.connect(audio.destination);
          source.start();
          return { source, volume };
        },
        catch: failed,
      });

    const play = Effect.fn('Speaker.play')(function* (
      pitch: number,
      seconds: number = NOTE_SECONDS
    ) {
      const audio = yield* running;
      const { recorded, speed } = recordingFor(pitch);
      const buffer = yield* load(audio, recorded);
      const length = Math.min(seconds, LONGEST_SECONDS);
      yield* Effect.acquireRelease(start(audio, buffer, speed, length), ({ source, volume }) =>
        Effect.sync(() => {
          source.stop();
          source.disconnect();
          volume.disconnect();
        })
      );
      yield* Effect.sleep(`${length} seconds`);
    }, Effect.scoped);

    return Speaker.of({ play });
  })
);
