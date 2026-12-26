import * as Context from 'effect/Context';
import type * as Effect from 'effect/Effect';
import type * as Scope from 'effect/Scope';
import type * as Stream from 'effect/Stream';

import type { Frame } from '@/core/pitch';

import type { MicError, MicFailed } from './errors';

/** `MicrophoneLive` has one version for browsers and one for phones. */
export class Microphone extends Context.Service<
  Microphone,
  {
    /** Asks for permission and turns the microphone on. It turns off when the scope closes. */
    readonly open: Effect.Effect<Stream.Stream<Frame, MicFailed>, MicError, Scope.Scope>;
  }
>()('acopitch/Microphone') {}
