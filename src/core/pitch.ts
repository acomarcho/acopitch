import * as Option from 'effect/Option';
import { hzToMidi } from './music';

/** A short slice of microphone sound. `at` is in seconds on the microphone's own clock. */
export interface Frame {
  readonly samples: Float32Array;
  readonly sampleRate: number;
  readonly at: number;
}

export interface Reading {
  readonly at: number;
  readonly pitch: Option.Option<number>;
}

const MIN_HZ = 70;
const MAX_HZ = 1100;
const UNCLEAR = 0.15;
const QUIET = 0.008;

/** Half the samples makes the search about four times cheaper, which phones need. */
const halve = ({ samples, sampleRate, at }: Frame): Frame => ({
  samples: Float32Array.from(
    { length: samples.length >> 1 },
    (_, i) => (samples[2 * i]! + samples[2 * i + 1]!) / 2
  ),
  sampleRate: sampleRate / 2,
  at,
});

/**
 * YIN pitch detection: slide the sound over itself and find the smallest shift at which it
 * matches. That shift is one vibration. None when it is quiet or has no clear pitch.
 */
const findHz = (samples: Float32Array, sampleRate: number): Option.Option<number> => {
  const loudness = Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length);
  if (loudness < QUIET) return Option.none();

  const maxShift = Math.min(Math.floor(sampleRate / MIN_HZ), samples.length >> 1);
  const minShift = Math.floor(sampleRate / MAX_HZ);
  const size = samples.length - maxShift;
  const mismatch = new Float32Array(maxShift + 1);
  for (let shift = 1; shift <= maxShift; shift++) {
    let sum = 0;
    for (let i = 0; i < size; i++) {
      const diff = samples[i]! - samples[i + shift]!;
      sum += diff * diff;
    }
    mismatch[shift] = sum;
  }

  let total = 0;
  let best = 0;
  for (let shift = 1; shift <= maxShift; shift++) {
    total += mismatch[shift]!;
    mismatch[shift] = (mismatch[shift]! * shift) / (total || 1);
    if (best === 0 && shift >= minShift && mismatch[shift]! < UNCLEAR) best = shift;
  }
  if (best === 0) return Option.none();
  while (best < maxShift && mismatch[best + 1]! < mismatch[best]!) best++;
  // A dip cut off by the end of the search is lower than any voice we listen for.
  if (best === maxShift) return Option.none();

  const before = mismatch[best - 1]!;
  const after = mismatch[best + 1]!;
  const curve = before - 2 * mismatch[best]! + after;
  const nudge = curve === 0 ? 0 : (before - after) / (2 * curve);
  return Option.some(sampleRate / (best + nudge));
};

export const readPitch = (frame: Frame): Reading => {
  const { samples, sampleRate, at } = frame.sampleRate > 32000 ? halve(frame) : frame;
  return { at, pitch: Option.map(findHz(samples, sampleRate), hzToMidi) };
};
