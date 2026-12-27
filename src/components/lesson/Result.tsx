import * as Option from 'effect/Option';
import { View } from 'react-native';

import { CompareSounds } from '@/components/lesson/CompareSounds';
import { describeTake } from '@/components/lesson/describeTake';
import { OffsetMeter } from '@/components/lesson/OffsetMeter';
import type { StepProps } from '@/components/lesson/types';
import { SealBubble } from '@/components/Seal';
import { Button, QuietButton } from '@/components/ui/button';
import { StepHeading, Text } from '@/components/ui/text';
import { type Direction, directionOf, isCorrect, NOTES, type Take } from '@/core/music';
import { LessonEvent } from '@/services/Lesson';

export function Result({
  state,
  question,
  send,
  take,
  guess,
}: StepProps & { take: Take; guess: Option.Option<Direction> }) {
  const correct = isCorrect(take);
  const name = NOTES[question.note].name;
  const title = Option.match(guess, {
    onNone: () => `That's ${name}!`,
    onSome: (direction) =>
      direction === directionOf(take)
        ? `Good ear, it was ${directionOf(take)}`
        : `It was ${directionOf(take)}, actually`,
  });

  return (
    <View className="grow gap-6">
      <View className="grow items-center justify-center gap-6">
        <SealBubble mood={correct ? 'sing' : 'smile'} />
        <StepHeading
          className={`text-center text-3xl leading-[38px] ${correct ? 'text-mint' : ''}`}>
          {title}
        </StepHeading>
        <OffsetMeter offset={take.offset} />
        <Text className="font-strong text-lg text-ink-soft">{describeTake(take)}</Text>
        {!correct && <CompareSounds name={name} take={take} playing={state.playing} send={send} />}
      </View>
      {correct ? (
        <Button variant="good" onPress={() => send(LessonEvent.Next())}>
          <Text>Next</Text>
        </Button>
      ) : (
        <View className="gap-2">
          <Button onPress={() => send(LessonEvent.TryAgain())}>
            <Text>Try again</Text>
          </Button>
          <QuietButton onPress={() => send(LessonEvent.Next())}>
            <Text>Skip this one</Text>
          </QuietButton>
        </View>
      )}
    </View>
  );
}
