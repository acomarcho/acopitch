import * as Option from 'effect/Option';
import { Volume2 } from '@/components/ui/icons';
import { View } from 'react-native';

import type { StepProps } from '@/components/lesson/types';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { NOTES, type Take } from '@/core/music';
import { LessonEvent } from '@/services/Lesson';

/** Plays the student's note and the right one, as often as they like. */
export function CompareSounds({ state, question, send, take }: StepProps & { take: Take }) {
  const sounds = [
    { label: 'Yours', pitch: take.pitch },
    { label: NOTES[question.note].name, pitch: take.target },
  ];
  return (
    <View className="w-full flex-row gap-3">
      {sounds.map(({ label, pitch }) => {
        const playing = Option.contains(state.playing, pitch);
        return (
          <Button
            key={label}
            variant={playing ? 'selected' : 'plain'}
            aria-label={`Hear ${label === 'Yours' ? 'your note' : label}`}
            className="flex-1"
            onPress={() => send(LessonEvent.Listen({ pitches: [pitch] }))}>
            <Icon as={Volume2} className={playing ? 'text-white' : 'text-ocean'} />
            <Text>{label}</Text>
          </Button>
        );
      })}
    </View>
  );
}
