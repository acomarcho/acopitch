import * as Option from 'effect/Option';
import { Volume2 } from '@/components/ui/icons';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import type { Take } from '@/core/music';
import type { SendShared } from '@/hooks/useLesson';
import { SharedEvent } from '@/services/Session';

/** Plays the student's note and the right one, as often as they like. */
export function CompareSounds({
  name,
  take,
  playing: sounding,
  send,
}: {
  /** What to call the right note. */
  name: string;
  take: Take;
  playing: Option.Option<number>;
  send: SendShared;
}) {
  const sounds = [
    { label: 'Yours', pitch: take.pitch },
    { label: name, pitch: take.target },
  ];
  return (
    <View className="w-full flex-row gap-3">
      {sounds.map(({ label, pitch }) => {
        const playing = Option.contains(sounding, pitch);
        return (
          <Button
            key={label}
            variant={playing ? 'selected' : 'plain'}
            aria-label={`Hear ${label === 'Yours' ? 'your note' : label}`}
            className="flex-1"
            onPress={() => send(SharedEvent.Listen({ pitches: [pitch] }))}>
            <Icon as={Volume2} className={playing ? 'text-white' : 'text-ocean'} />
            <Text>{label}</Text>
          </Button>
        );
      })}
    </View>
  );
}
