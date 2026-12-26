import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Effect from 'effect/Effect';
import * as Layer from 'effect/Layer';
import * as KeyValueStore from 'effect/persistence/KeyValueStore';

const attempt = <A>(method: string, key: string | undefined, run: () => Promise<A>) =>
  Effect.tryPromise({
    try: run,
    catch: (cause) =>
      new KeyValueStore.KeyValueStoreError({
        message: 'The device storage did not answer',
        method,
        cause,
        ...(key === undefined ? {} : { key }),
      }),
  });

/** localStorage in browsers, the app's own storage on phones. */
export const DeviceStorage = Layer.succeed(
  KeyValueStore.KeyValueStore,
  KeyValueStore.makeStringOnly({
    get: (key) =>
      attempt('get', key, () => AsyncStorage.getItem(key)).pipe(Effect.map((v) => v ?? undefined)),
    set: (key, value) => attempt('set', key, () => AsyncStorage.setItem(key, value)),
    remove: (key) => attempt('remove', key, () => AsyncStorage.removeItem(key)),
    clear: attempt('clear', undefined, () => AsyncStorage.clear()),
    keys: attempt('keys', undefined, () => AsyncStorage.getAllKeys()),
    size: attempt('size', undefined, () => AsyncStorage.getAllKeys()).pipe(
      Effect.map((keys) => keys.length)
    ),
  })
);
