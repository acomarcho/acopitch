import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import * as Layer from 'effect/Layer';
import * as Option from 'effect/Option';
import * as Schema from 'effect/Schema';
import * as SubscriptionRef from 'effect/SubscriptionRef';
import * as KeyValueStore from 'effect/persistence/KeyValueStore';

import type { Stars } from '@/core/levels';
import { MELODY_SECONDS, type MelodySeconds } from '@/core/memory';

export const Save = Schema.Struct({
  stars: Schema.Record(Schema.String, Schema.Literals([0, 1, 2, 3])),
  voice: Schema.Literals(['low', 'high']),
  /** Shows the live pitch and offers the whole scale during lessons. Missing in older saves. */
  helper: Schema.optionalKey(Schema.Boolean),
  /** How long pitch memory waits, usually with a melody. Missing until it is changed. */
  melodySeconds: Schema.optionalKey(Schema.Literals(MELODY_SECONDS)),
  /** Whether that melody plays at all. Without it the wait is silent. Missing in older saves, where it is on. */
  melody: Schema.optionalKey(Schema.Boolean),
});
export type Save = typeof Save.Type;

const KEY = 'progress-v1';
/** New students start with a silent wait, which is easier. */
const FRESH: Save = { stars: {}, voice: 'low', melody: false };

export class Progress extends Context.Service<
  Progress,
  {
    readonly save: SubscriptionRef.SubscriptionRef<Save>;
    /** Keeps the best result of a level. */
    finish(level: { readonly id: string }, stars: Stars): Effect.Effect<void>;
    setVoice(voice: Save['voice']): Effect.Effect<void>;
    setHelper(helper: boolean): Effect.Effect<void>;
    setMelodySeconds(seconds: MelodySeconds): Effect.Effect<void>;
    setMelody(melody: boolean): Effect.Effect<void>;
  }
>()('acopitch/Progress') {
  static readonly layer = Layer.effect(
    Progress,
    Effect.gen(function* () {
      const store = KeyValueStore.toSchemaStore(yield* KeyValueStore.KeyValueStore, Save);
      const loaded = yield* store.get(KEY).pipe(
        Effect.map(Option.getOrElse(() => FRESH)),
        // Unreadable progress must not lock the student out of the app.
        Effect.catchTag(['KeyValueStoreError', 'SchemaError'], (error) =>
          Effect.logWarning('Starting fresh, saved progress is unreadable', error).pipe(
            Effect.as(FRESH)
          )
        )
      );
      const save = yield* SubscriptionRef.make(loaded);

      const change = Effect.fnUntraced(function* (update: (save: Save) => Save) {
        const next = yield* SubscriptionRef.updateAndGet(save, update);
        yield* store.set(KEY, next).pipe(
          // The app keeps working from memory when the device refuses to store it.
          Effect.catchTag(['KeyValueStoreError', 'SchemaError'], (error) =>
            Effect.logWarning('Progress was not saved', error)
          )
        );
      });

      return Progress.of({
        save,
        finish: Effect.fn('Progress.finish')((level, stars) =>
          change((s) => ({
            ...s,
            stars: { ...s.stars, [level.id]: Math.max(stars, s.stars[level.id] ?? 0) as Stars },
          }))
        ),
        setVoice: Effect.fn('Progress.setVoice')((voice) => change((s) => ({ ...s, voice }))),
        setHelper: Effect.fn('Progress.setHelper')((helper) => change((s) => ({ ...s, helper }))),
        setMelody: Effect.fn('Progress.setMelody')((melody) => change((s) => ({ ...s, melody }))),
        setMelodySeconds: Effect.fn('Progress.setMelodySeconds')((melodySeconds) =>
          change((s) => ({ ...s, melodySeconds }))
        ),
      });
    })
  );
}
