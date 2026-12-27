import type { Frame } from '@/core/pitch';
import { midiToHz } from '@/core/music';

const SAMPLE_RATE = 44100;
const WINDOW = 4096;
const EVERY = 0.05;

/** The pitch being hummed at a moment, or undefined for silence. */
export type Melody = (seconds: number) => number | undefined;

/**
 * A made-up human hum: overtones, 5.5 Hz vibrato, small random pitch drift and breath noise,
 * cut into the same frames the browser microphone gives. `bass` is how much of the lowest tone
 * the microphone picks up, because small ones lose most of it.
 */
export const hum = (
  melody: Melody,
  seconds: number,
  { vibrato = 0.25, noise = 0.01, volume = 1, bass = 1 } = {}
) => {
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const samples = new Float32Array(Math.round(seconds * SAMPLE_RATE));
  let phase = 0;
  let drift = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / SAMPLE_RATE;
    const pitch = melody(t);
    drift = drift * 0.9999 + random() * 0.0005;
    let value = random() * noise;
    if (pitch !== undefined) {
      const wobble = vibrato * Math.sin(2 * Math.PI * 5.5 * t) + drift;
      phase += (2 * Math.PI * midiToHz(pitch + wobble)) / SAMPLE_RATE;
      value +=
        0.12 * (bass * Math.sin(phase) + 0.7 * Math.sin(2 * phase) + 0.3 * Math.sin(3 * phase));
    }
    samples[i] = value * volume;
  }
  const frames: Array<Frame> = [];
  for (let end = WINDOW / SAMPLE_RATE; end <= seconds; end += EVERY) {
    const last = Math.round(end * SAMPLE_RATE);
    frames.push({ samples: samples.slice(last - WINDOW, last), sampleRate: SAMPLE_RATE, at: end });
  }
  return frames;
};
