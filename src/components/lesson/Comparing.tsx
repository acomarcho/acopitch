import * as Option from 'effect/Option';
import { ArrowDown, ArrowUp } from '@/components/ui/icons';
import { View } from 'react-native';

import { CompareSounds } from '@/components/lesson/CompareSounds';
import type { StepProps } from '@/components/lesson/types';
import { SealBubble } from '@/components/Seal';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { StepHeading, Text } from '@/components/ui/text';
import { NOTES, type Take } from '@/core/music';
import { LessonEvent } from '@/services/Lesson';

/** After a miss, the student works out by ear which way they were off. */
export function Comparing({ state, question, send, take }: StepProps & { take: Take }) {
  const name = NOTES[question.note].name;
  return (
    <View className="grow gap-6">
      <View className="grow items-center justify-center gap-6">
        <SealBubble mood={Option.isSome(state.playing) ? 'listen' : 'think'} />
        <View className="items-center gap-2">
          <Text className="font-strong text-lg text-coral">Not quite</Text>
          <StepHeading className="text-center text-3xl leading-[38px]">
            Was yours higher or lower than {name}?
          </StepHeading>
        </View>
        <CompareSounds name={name} take={take} playing={state.playing} send={send} />
      </View>
      <View className="flex-row gap-3">
        <Button className="flex-1" onPress={() => send(LessonEvent.Guess({ direction: 'lower' }))}>
          <Icon as={ArrowDown} strokeWidth={3} />
          <Text>Lower</Text>
        </Button>
        <Button className="flex-1" onPress={() => send(LessonEvent.Guess({ direction: 'higher' }))}>
          <Icon as={ArrowUp} strokeWidth={3} />
          <Text>Higher</Text>
        </Button>
      </View>
    </View>
  );
}
