import * as Context from 'effect/Context';
import type * as Effect from 'effect/Effect';

import type { SoundFailed } from './errors';

export class Speaker extends Context.Service<
  Speaker,
  {
    /**
     * Plays one note and finishes when it has faded out, or after `seconds` for a short one.
     * Interrupting it stops the sound.
     */
    play(pitch: number, seconds?: number): Effect.Effect<void, SoundFailed>;
  }
>()('acopitch/Speaker') {}
