import { View } from 'react-native';

import { CompareSounds } from '@/components/lesson/CompareSounds';
import { describeTake } from '@/components/lesson/describeTake';
import { NoteSlots } from '@/components/memory/NoteSlots';
import { SealBubble } from '@/components/Seal';
import { Button, QuietButton } from '@/components/ui/button';
import { StepHeading, Text } from '@/components/ui/text';
import { isCorrect, type Take } from '@/core/music';
import type { SendMemory } from '@/hooks/useLesson';
import { MemoryEvent, type MemoryState } from '@/services/MemoryLesson';

/** Shows which notes stuck. The missed ones can be compared by ear. */
export function MemoryResult({
  state,
  takes,
  send,
}: {
  state: MemoryState;
  takes: ReadonlyArray<Take>;
  send: SendMemory;
}) {
  const right = takes.filter(isCorrect).length;
  const all = right === takes.length;
  const title = all
    ? 'You kept it!'
    : right > 0
      ? `${right} of ${takes.length} kept`
      : 'It slipped away';
  return (
    <View className="grow gap-6">
      <View className="grow items-center justify-center gap-6">
        <SealBubble mood={all ? 'sing' : 'smile'} size={takes.length > 1 && !all ? 120 : 176} />
        <StepHeading className={`text-center text-3xl leading-[38px] ${all ? 'text-mint' : ''}`}>
          {title}
        </StepHeading>
        <View className="w-full max-w-sm gap-3">
          {takes.map((take, i) => {
            const correct = isCorrect(take);
            return (
              <View key={i} className="gap-4 rounded-[24px] border-2 border-line bg-white p-4">
                <View className="flex-row items-center gap-3">
                  <NoteSlots
                    size="small"
                    slots={[correct ? 'right' : 'wrong']}
                    label={correct ? 'Right' : 'Wrong'}
                  />
                  <View className="flex-1">
                    {takes.length > 1 && (
                      <Text className="font-display text-lg leading-6">Note {i + 1}</Text>
                    )}
                    <Text className="text-ink-soft">{describeTake(take)}</Text>
                  </View>
                </View>
                {!correct && (
                  <CompareSounds name="Right" take={take} playing={state.playing} send={send} />
                )}
              </View>
            );
          })}
        </View>
      </View>
      {all ? (
        <Button variant="good" onPress={() => send(MemoryEvent.Next())}>
          <Text>Next</Text>
        </Button>
      ) : (
        <View className="gap-2">
          <Button onPress={() => send(MemoryEvent.TryAgain())}>
            <Text>Try again</Text>
          </Button>
          <QuietButton onPress={() => send(MemoryEvent.Next())}>
            <Text>Skip this one</Text>
          </QuietButton>
        </View>
      )}
    </View>
  );
}
