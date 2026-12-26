import { midiToHz } from './music';

export const NOTE_SECONDS = 1.4;

const ATTACK_SECONDS = 0.02;
const RELEASE_SECONDS = 0.25;
/** Overtones keep low notes audible on phone speakers, which can't play the lowest tones. */
const OVERTONES = [1, 0.6, 0.35, 0.18, 0.1, 0.05];

/** A soft, steady tone that is easy to hum along to. */
export const renderNote = (
  pitch: number,
  sampleRate: number,
  seconds: number = NOTE_SECONDS
): Float32Array<ArrayBuffer> => {
  const length = Math.round(seconds * sampleRate);
  const step = (2 * Math.PI * midiToHz(pitch)) / sampleRate;
  const samples = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const envelope =
      Math.min(1, t / ATTACK_SECONDS) *
      Math.min(1, (seconds - t) / RELEASE_SECONDS) *
      (0.55 + 0.45 * Math.exp(-3 * t));
    let value = 0;
    for (let n = 0; n < OVERTONES.length; n++)
      value += OVERTONES[n]! * Math.sin(step * (n + 1) * i);
    samples[i] = 0.22 * envelope * value;
  }
  return samples;
};
