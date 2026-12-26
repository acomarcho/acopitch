import * as Schema from 'effect/Schema';

/** The student or the browser said no to the microphone. */
export class MicBlocked extends Schema.TaggedError<MicBlocked>()('MicBlocked', {}) {}

/** There is no microphone, or the page is not allowed to look for one. */
export class MicMissing extends Schema.TaggedError<MicMissing>()('MicMissing', {}) {}

/** The microphone exists but did not start, or stopped working. */
export class MicFailed extends Schema.TaggedError<MicFailed>()('MicFailed', {
  cause: Schema.Defect(),
}) {}

export type MicError = MicBlocked | MicMissing | MicFailed;

/** The device could not play a sound. */
export class SoundFailed extends Schema.TaggedError<SoundFailed>()('SoundFailed', {
  cause: Schema.Defect(),
}) {}
