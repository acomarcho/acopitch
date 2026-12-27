import * as Option from 'effect/Option';
import type { Reading } from './pitch';

/** How long one steady note must last to count as an answer. */
export const HOLD_SECONDS = 3;
/** A breath or a dropped reading this short does not end the hold. */
const GAP_SECONDS = 0.3;
/** How far a voice may wobble around its own note, in semitones. */
const WOBBLE = 0.8;
/** The live pitch is the middle of this many seconds, so it does not jump around. */
const RECENT_SECONDS = 0.25;
/** Voices slide into a note, so the start does not count towards the answer. */
const SETTLE_SECONDS = 0.5;

interface Heard {
  readonly at: number;
  readonly pitch: number;
}

export interface Hold {
  /** The readings of the note being held right now. */
  readonly held: ReadonlyArray<Heard>;
  /** Everything from the last moment, for showing the live pitch. */
  readonly recent: ReadonlyArray<Heard>;
}

export interface HoldStatus {
  readonly progress: number;
  /** The pitch right now, whether it is held or not. */
  readonly pitch: Option.Option<number>;
  /** The held pitch, once it lasted long enough. */
  readonly answer: Option.Option<number>;
}

export const emptyHold: Hold = { held: [], recent: [] };

const median = (values: ReadonlyArray<number>): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
};

const advance = (held: Hold['held'], reading: Reading): Hold['held'] => {
  const last = held.at(-1);
  const lapsed = last === undefined || reading.at - last.at > GAP_SECONDS;
  const current = lapsed ? [] : held;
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
  const next = advance(hold.held, reading);
  const recent = [
    ...hold.recent.filter((h) => reading.at - h.at < RECENT_SECONDS),
    ...Option.toArray(reading.pitch).map((pitch) => ({ at: reading.at, pitch })),
  ];
  const start = next[0]?.at ?? reading.at;
  const progress = Math.min(1, ((next.at(-1)?.at ?? start) - start) / HOLD_SECONDS);
  const settled = next.filter((h) => h.at - start >= SETTLE_SECONDS).map((h) => h.pitch);
  return [
    { held: next, recent },
    [
      {
        progress,
        pitch: recent.length === 0 ? Option.none() : Option.some(median(recent.map((h) => h.pitch))),
        answer: progress < 1 ? Option.none() : Option.some(median(settled)),
      },
    ],
  ];
};
