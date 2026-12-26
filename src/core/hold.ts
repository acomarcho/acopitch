import * as Option from 'effect/Option';
import type { Reading } from './pitch';

/** How long one steady note must last to count as an answer. */
export const HOLD_SECONDS = 3;
/** A breath or a dropped reading this short does not end the hold. */
const GAP_SECONDS = 0.3;
/** How far a voice may wobble around its own note, in semitones. */
const WOBBLE = 0.8;
/** Voices slide into a note, so the start does not count towards the answer. */
const SETTLE_SECONDS = 0.5;

interface Heard {
  readonly at: number;
  readonly pitch: number;
}

/** The readings of the note being held right now. */
export type Hold = ReadonlyArray<Heard>;

export interface HoldStatus {
  readonly progress: number;
  /** The held pitch, once it lasted long enough. */
  readonly answer: Option.Option<number>;
}

export const emptyHold: Hold = [];

const median = (values: ReadonlyArray<number>): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
};

const advance = (hold: Hold, reading: Reading): Hold => {
  const last = hold.at(-1);
  const lapsed = last === undefined || reading.at - last.at > GAP_SECONDS;
  const current = lapsed ? emptyHold : hold;
  if (Option.isNone(reading.pitch)) return current;

  const heard = { at: reading.at, pitch: reading.pitch.value };
  const strayed =
    current.length > 0 && Math.abs(heard.pitch - median(current.map((h) => h.pitch))) > WOBBLE;
  // A stray is ignored for now. If the voice stays there, the old note lapses and this one starts.
  return strayed ? current : [...current, heard];
};

/** Feeds one reading in. Shaped for `Stream.mapAccum`. */
export const stepHold = (
  hold: Hold,
  reading: Reading
): readonly [Hold, ReadonlyArray<HoldStatus>] => {
  const next = advance(hold, reading);
  const start = next[0]?.at ?? reading.at;
  const progress = Math.min(1, ((next.at(-1)?.at ?? start) - start) / HOLD_SECONDS);
  const settled = next.filter((h) => h.at - start >= SETTLE_SECONDS).map((h) => h.pitch);
  return [
    next,
    [{ progress, answer: progress < 1 ? Option.none() : Option.some(median(settled)) }],
  ];
};
