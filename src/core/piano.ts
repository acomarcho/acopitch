/** How long a note rings, including its fade. The recordings in assets/piano are this long. */
export const NOTE_SECONDS = 1.6;

/** The recorded notes: F#2 to F#5, one every 3 semitones. */
export const RECORDED = [42, 45, 48, 51, 54, 57, 60, 63, 66, 69, 72, 75, 78] as const;
export type Recorded = (typeof RECORDED)[number];

/** The closest recording, and how much faster to play it to land exactly on the pitch. */
export const recordingFor = (pitch: number): { recorded: Recorded; speed: number } => {
  const recorded = RECORDED.reduce((best, next) =>
    Math.abs(next - pitch) < Math.abs(best - pitch) ? next : best
  );
  return { recorded, speed: 2 ** ((pitch - recorded) / 12) };
};
