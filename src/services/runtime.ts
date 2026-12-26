import * as Layer from 'effect/Layer';
import * as ManagedRuntime from 'effect/ManagedRuntime';

import { DeviceStorage } from './DeviceStorage';
import { MicrophoneLive } from './MicrophoneLive';
import { Progress } from './Progress';
import { SpeakerLive } from './SpeakerLive';

/** Runs every Effect the screens start. */
export const runtime = ManagedRuntime.make(
  Layer.mergeAll(SpeakerLive, MicrophoneLive, Progress.layer.pipe(Layer.provide(DeviceStorage)))
);
