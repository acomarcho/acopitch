/** How long a note rings, including its fade. */
export const NOTE_SECONDS = 1.6;
/** The longest a note can ring. The recordings in assets/piano last this long at any speed. */
export const LONGEST_SECONDS = 4;

/** The recorded notes: F#2 to C6, one every 3 semitones. */
export const RECORDED = [42, 45, 48, 51, 54, 57, 60, 63, 66, 69, 72, 75, 78, 81, 84] as const;
export type Recorded = (typeof RECORDED)[number];

/** The closest recording, and how much faster to play it to land exactly on the pitch. */
export const recordingFor = (pitch: number): { recorded: Recorded; speed: number } => {
  const recorded = RECORDED.reduce((best, next) =>
    Math.abs(next - pitch) < Math.abs(best - pitch) ? next : best
  );
  return { recorded, speed: 2 ** ((pitch - recorded) / 12) };
};
