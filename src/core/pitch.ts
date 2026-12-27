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
/** Laptops and phones far from the mouth give very quiet sound. Below this it is only the room. */
const QUIET = 0.0015;
/** How well the sound must repeat itself to be a voice: 1 is a perfect repeat, 0 is noise. */
const CLEAR = 0.6;
/** A repeat almost as good as the best one, but shorter, is the real vibration. */
const NEARLY_BEST = 0.93;

const halve = (samples: Float32Array): Float32Array => {
  const half = new Float32Array(samples.length >> 1);
  for (let i = 0; i < half.length; i++) half[i] = (samples[2 * i]! + samples[2 * i + 1]!) / 2;
  return half;
};

/** Keeps only one side of a frequency (the standard second-order audio filter). */
const keep = (side: 'below' | 'above', hz: number, samples: Float32Array, sampleRate: number) => {
  const angle = (2 * Math.PI * hz) / sampleRate;
  const cos = Math.cos(angle);
  const slope = Math.sin(angle) / Math.SQRT2;
  const scale = 1 + slope;
  const middle = (side === 'below' ? 1 - cos : -(1 + cos)) / scale;
  const outer = Math.abs(middle) / 2;
  const back1 = (-2 * cos) / scale;
  const back2 = (1 - slope) / scale;
  const out = new Float32Array(samples.length);
  // Starts as if the first sample had always been there, so there is no click at the edge.
  let in1 = samples[0]!;
  let in2 = in1;
  let out1 = side === 'below' ? in1 : 0;
  let out2 = out1;
  for (let i = 0; i < samples.length; i++) {
    const value = outer * (samples[i]! + in2) + middle * in1 - back1 * out1 - back2 * out2;
    in2 = in1;
    in1 = samples[i]!;
    out2 = out1;
    out1 = value;
    out[i] = value;
  }
  return out;
};

/** How well the sound matches itself after this shift, from -1 to 1. */
const match = (samples: Float32Array, shift: number): number => {
  let product = 0;
  let energy = 0;
  for (let i = 0; i + shift < samples.length; i++) {
    const a = samples[i]!;
    const b = samples[i + shift]!;
    product += a * b;
    energy += a * a + b * b;
  }
  return energy === 0 ? 0 : (2 * product) / energy;
};

/** How much the sound differs from itself after this shift. Lowest at one whole vibration. */
const difference = (samples: Float32Array, shift: number, size: number): number => {
  let sum = 0;
  for (let i = 0; i < size; i++) sum += (samples[i]! - samples[i + shift]!) ** 2;
  return sum;
};

/**
 * McLeod pitch detection: slide the sound over itself and find the shift at which it matches.
 * That shift is one vibration. It looks everywhere at a low sample rate, which is cheap, and then
 * only around the answer at double that rate. None when it is quiet or has no clear pitch.
 */
const findHz = (sound: Float32Array, sampleRate: number): Option.Option<number> => {
  // Hiss sits above a hum and rumble below it. Weak microphones have plenty of both.
  const voice = keep('above', 80, keep('below', 1500, sound, sampleRate), sampleRate);
  const coarse = halve(voice);
  const loudness = Math.sqrt(coarse.reduce((sum, v) => sum + v * v, 0) / coarse.length);
  if (loudness < QUIET) return Option.none();

  const maxShift = Math.min(Math.floor(sampleRate / 2 / MIN_HZ), coarse.length >> 1) + 1;
  const matches = Float32Array.from({ length: maxShift + 1 }, (_, shift) => match(coarse, shift));
  // Every sound matches itself at tiny shifts, so the search starts after the first mismatch.
  const mismatch = matches.findIndex((m) => m <= 0);
  if (mismatch === -1) return Option.none();
  const peaks: Array<number> = [];
  for (let s = Math.max(mismatch, Math.floor(sampleRate / 2 / MAX_HZ)); s < maxShift; s++) {
    if (matches[s]! >= matches[s - 1]! && matches[s]! >= matches[s + 1]!) peaks.push(s);
  }
  const best = Math.max(0, ...peaks.map((s) => matches[s]!));
  if (best < CLEAR) return Option.none();
  const rough = 2 * peaks.find((s) => matches[s]! >= NEARLY_BEST * best)!;

  // Measured on the sound as it came in: without its overtones a piano reads up to 12 cents flat.
  const size = sound.length - rough - 3;
  const near = [-3, -2, -1, 0, 1, 2, 3].map((step) => difference(sound, rough + step, size));
  const at = near.indexOf(Math.min(...near.slice(1, -1)), 1);
  const before = near[at - 1]!;
  const after = near[at + 1]!;
  const curve = before - 2 * near[at]! + after;
  const nudge = curve === 0 ? 0 : (before - after) / (2 * curve);
  const shift = rough + at - 3;
  return Option.some(sampleRate / (shift + nudge));
};

export const readPitch = ({ samples, sampleRate, at }: Frame): Reading => {
  let sound = samples;
  let rate = sampleRate;
  while (rate > 32000) {
    sound = halve(sound);
    rate /= 2;
  }
  return { at, pitch: Option.map(findHz(sound, rate), hzToMidi) };
};
