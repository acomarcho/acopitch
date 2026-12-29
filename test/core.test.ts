/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { assert, beforeAll, describe, it } from '@effect/vitest';
import { Effect, Option, Random } from 'effect';
import { MPEGDecoder } from 'mpg123-decoder';

import { emptyHold, stepHold } from '@/core/hold';
import { isUnlocked, LEVELS, passedCount, starsFor } from '@/core/levels';
import {
  directionOf,
  isCorrect,
  judgeHum,
  judgePick,
  midiToHz,
  pitchOf,
  placeHum,
  SCALE,
} from '@/core/music';
import { LONGEST_SECONDS, RECORDED, recordingFor } from '@/core/piano';
import { readPitch } from '@/core/pitch';
import { makeQuestions } from '@/core/questions';

import { hum, type Melody } from './voice';

/** Runs a hum through the real pitch reader and hold tracker. */
const listen = (melody: Melody, seconds: number, options?: Parameters<typeof hum>[2]) => {
  let hold = emptyHold;
  for (const frame of hum(melody, seconds, options)) {
    const [next, [status]] = stepHold(hold, readPitch(frame));
    hold = next;
    if (status && Option.isSome(status.answer)) return { at: frame.at, pitch: status.answer.value };
  }
  return undefined;
};

describe('the piano', () => {
  const recordings = new Map<number, { samples: Float32Array; sampleRate: number }>();

  beforeAll(async () => {
    const decoder = new MPEGDecoder();
    await decoder.ready;
    for (const recorded of RECORDED) {
      const file = readFileSync(join(import.meta.dirname, `../assets/piano/${recorded}.mp3`));
      const { channelData, sampleRate } = decoder.decode(file);
      recordings.set(recorded, { samples: channelData[0]!, sampleRate });
      await decoder.reset();
    }
    decoder.free();
  });

  /** The app's own pitch reader, on a note played at the speed the app would use. */
  const heardAt = (pitch: number, seconds: number, size = 4096) => {
    const { recorded, speed } = recordingFor(pitch);
    const { samples, sampleRate } = recordings.get(recorded)!;
    const from = Math.round(seconds * sampleRate);
    const frame = { samples: samples.slice(from, from + size), sampleRate: sampleRate * speed };
    return Option.getOrThrow(readPitch({ ...frame, at: 0 }).pitch);
  };

  it('plays every note on pitch, and never sinks while it fades', () => {
    // The lowest and highest notes of both voices, and notes in between like a student's own hum.
    for (let pitch = 43; pitch <= 76; pitch += 0.5) {
      for (const seconds of [0.1, 0.3, 0.6, 0.9, 1.2, 1.4, 2, 2.5, 3, 3.5, 3.8]) {
        assert.closeTo(heardAt(pitch, seconds), pitch, 0.03, `note ${pitch} after ${seconds} s`);
      }
    }
  });

  it('plays the high octave of the guessing trainer on pitch too', () => {
    for (let pitch = 77; pitch <= 83; pitch++) {
      for (const seconds of [0.1, 0.3, 0.6, 0.9, 1.2, 1.4]) {
        assert.closeTo(heardAt(pitch, seconds), pitch, 0.05, `note ${pitch} after ${seconds} s`);
      }
    }
  });

  it('can still be heard after 3.5 seconds', () => {
    for (const { samples, sampleRate } of recordings.values()) {
      const loudness = (from: number) =>
        Math.sqrt(
          samples
            .slice(from * sampleRate, (from + 0.2) * sampleRate)
            .reduce((sum, sample) => sum + sample ** 2, 0)
        );
      assert.isAbove(loudness(3.5), 0.15 * loudness(0.2));
    }
  });

  it('rings for as long as the app may want, and ends in silence', () => {
    const fastest = Math.max(
      ...Array.from({ length: 67 }, (_, i) => recordingFor(43 + i / 2).speed)
    );
    for (const { samples, sampleRate } of recordings.values()) {
      assert.isAtLeast(samples.length / sampleRate / fastest, LONGEST_SECONDS);
      assert.isBelow(Math.max(...samples.slice(-sampleRate / 100).map(Math.abs)), 0.005);
    }
  });
});

describe('reading a pitch', () => {
  it('reads every note to within 5 cents, in the frames of browsers and phones', () => {
    for (let pitch = 43; pitch <= 79; pitch++) {
      for (const [sampleRate, size] of [
        [22050, 2048],
        [44100, 4096],
        [48000, 4096],
      ] as const) {
        const step = (2 * Math.PI * midiToHz(pitch)) / sampleRate;
        const samples = Float32Array.from(
          { length: size },
          (_, i) => 0.1 * (Math.sin(step * i) + 0.6 * Math.sin(2 * step * i))
        );
        const read = Option.getOrThrow(readPitch({ samples, sampleRate, at: 0 }).pitch);
        assert.closeTo(read, pitch, 0.05, `note ${pitch} at ${sampleRate} Hz`);
      }
    }
  });

  it('hears a hum through a weak microphone', () => {
    for (const pitch of [43, 57, 67, 76]) {
      for (const options of [{ noise: 0.12 }, { bass: 0.1, noise: 0.05, volume: 0.05 }]) {
        const answer = listen(() => pitch, 3.6, options);
        assert.isDefined(answer, `note ${pitch} with ${JSON.stringify(options)}`);
        // Any octave counts, so only the place within the octave matters.
        const off = answer!.pitch - pitch;
        assert.closeTo(off - 12 * Math.round(off / 12), 0, 0.15);
        assert.closeTo(answer!.at, 3.1, 0.3);
      }
    }
  });

  it('hears nothing in noise, or in a faint steady drone like a fridge', () => {
    assert.isUndefined(listen(() => undefined, 5, { noise: 0.2 }));
    assert.isUndefined(listen(() => 50, 5, { volume: 0.01 }));
  });
});

describe('holding a note', () => {
  it('survives a short breath but not a long one', () => {
    const breath =
      (length: number): Melody =>
      (t) =>
        t > 1.5 && t < 1.5 + length ? undefined : 57;
    assert.closeTo(listen(breath(0.1), 6)!.at, 3.1, 0.2);
    assert.isAbove(listen(breath(0.8), 6)!.at, 5);
  });

  it('starts over when the voice moves to another note', () => {
    const answer = listen((t) => (t < 2 ? 57 : 60), 7);
    assert.closeTo(answer!.pitch, 60, 0.1);
    assert.isAbove(answer!.at, 5);
  });

  it('never accepts a voice that keeps sliding', () => {
    assert.isUndefined(listen((t) => 50 + t * 1.5, 8));
  });
});

describe('judging', () => {
  it('accepts any octave, and up to three quarters of a semitone off', () => {
    for (const pitch of [52, 64, 76, 64.7, 51.3])
      assert.isTrue(isCorrect(judgeHum('MI', 60, pitch)));
    for (const pitch of [64.8, 63.2, 65, 60]) assert.isFalse(isCorrect(judgeHum('MI', 60, pitch)));
  });

  it('knows the direction and compares in the octave of the voice', () => {
    const flat = judgeHum('SO', 60, 54);
    assert.strictEqual(flat.target, 55);
    assert.strictEqual(directionOf(flat), 'lower');
    assert.strictEqual(directionOf(judgeHum('SO', 60, 68)), 'higher');
  });

  it('does not take the DO that was just played for high DO', () => {
    const same = judgeHum('HIGH_DO', 48, 48);
    assert.isFalse(isCorrect(same));
    assert.strictEqual(directionOf(same), 'lower');
    assert.isTrue(isCorrect(judgeHum('HIGH_DO', 48, 60)));
    assert.isTrue(isCorrect(judgeHum('HIGH_DO', 48, 72)));
  });

  it('puts the helper arrow on the step being hummed', () => {
    // Every step around MI, hummed as written and one octave lower.
    for (const note of ['DO', 'RE', 'MI', 'FA', 'SO', 'LA'] as const) {
      for (const octave of [0, -12]) {
        const { step, right } = placeHum('MI', 48, pitchOf(note, 48) + octave);
        assert.closeTo(step, SCALE.indexOf(note), 1e-9);
        assert.strictEqual(right, note === 'MI');
      }
    }
    // Halfway between MI and SO on the keyboard is past FA.
    assert.closeTo(placeHum('MI', 48, 54).step, 3.5, 1e-9);
  });

  it('turns the helper arrow green exactly when the answer would be right', () => {
    for (const note of SCALE.slice(1)) {
      for (let pitch = 36; pitch <= 84; pitch += 0.23) {
        const { step, right } = placeHum(note, 48, pitch);
        assert.strictEqual(right, isCorrect(judgeHum(note, 48, pitch)));
        if (right) assert.closeTo(step, SCALE.indexOf(note), 0.76);
        assert.isAtLeast(step, -0.5);
        assert.isAtMost(step, 7.5);
      }
    }
    // The DO that was just played is a whole scale below high DO.
    assert.deepStrictEqual(placeHum('HIGH_DO', 48, 48), { step: 0, right: false });
  });

  it('gives stars for first tries', () => {
    assert.deepStrictEqual(
      [10, 9, 7, 5, 4].map((n) => starsFor(n, 10)),
      [3, 3, 2, 1, 0]
    );
  });
});

describe('the path of levels', () => {
  it('opens the passed levels and the next one, and nothing after it', () => {
    const [first, second, third] = LEVELS.map((level) => level.id) as [string, string, string];
    const open = (stars: Parameters<typeof isUnlocked>[2]) =>
      LEVELS.filter((level) => isUnlocked(LEVELS, level, stars)).map((level) => level.id);
    assert.deepStrictEqual(open({}), [first]);
    assert.deepStrictEqual(open({ [first]: 1, [second]: 3 }), [first, second, third]);
    // Another trainer's stars are in the same save, and a level without stars is not passed.
    assert.strictEqual(passedCount(LEVELS, { [first]: 1, [second]: 0, 'memory-1': 3 }), 1);
  });
});

describe('questions', () => {
  it.effect('fit every level, for 20 different shuffles', () =>
    Effect.gen(function* () {
      for (const level of LEVELS) {
        // G2 to G4 for male voices, F3 to E5 for female ones.
        for (const [voice, lowest, highest] of [
          ['low', 43, 67],
          ['high', 53, 76],
        ] as const) {
          const questions = yield* makeQuestions(level, voice);
          assert.lengthOf(questions, level.questions);
          assert.sameMembers([...new Set(questions.map((q) => q.note))], [...level.notes]);
          if (level.introduces) assert.strictEqual(questions[0]!.note, level.introduces);
          questions.forEach((q, i) => {
            assert.notStrictEqual(q.key, questions[i - 1]?.key);
            assert.lengthOf(new Set(q.options), level.notes.length === 1 ? 3 : 4);
            const right = q.options.filter((o) => isCorrect(judgePick(q.note, q.key, o)));
            assert.deepStrictEqual(right, [pitchOf(q.note, q.key)]);
          });
          const sounds = questions.flatMap((q) => [q.key, ...q.options]);
          assert.isAtLeast(Math.min(...sounds), lowest);
          assert.isAtMost(Math.max(...sounds), highest);
        }
      }
    }).pipe((run) =>
      Effect.forEach(
        Array.from({ length: 20 }, (_, i) => i),
        (seed) => Random.withSeed(run, `s${seed}`)
      )
    )
  );
});
