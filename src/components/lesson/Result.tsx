import * as Option from 'effect/Option';
import { View } from 'react-native';

import { CompareSounds } from '@/components/lesson/CompareSounds';
import { OffsetMeter } from '@/components/lesson/OffsetMeter';
import type { StepProps } from '@/components/lesson/types';
import { SealBubble } from '@/components/Seal';
import { Button, QuietButton } from '@/components/ui/button';
import { Heading, Text } from '@/components/ui/text';
import { type Direction, directionOf, isCorrect, NOTES, type Take } from '@/core/music';
import { LessonEvent } from '@/services/Lesson';

const DIRECTION_WORDS: Record<Direction, string> = { higher: 'too high', lower: 'too low' };

/** One semitone is the step between two neighbouring piano keys. */
const describe = (take: Take): string => {
  const size = Math.abs(take.offset);
  const way = DIRECTION_WORDS[directionOf(take)];
  if (isCorrect(take)) return size < 0.15 ? 'Spot on' : `Just a touch ${way}`;
  const keys = Math.round(size);
  return size < 0.95
    ? `Almost 1 piano key ${way}`
    : `About ${keys} piano key${keys === 1 ? '' : 's'} ${way}`;
};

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
        <Heading
          aria-live="polite"
          className={`text-center text-3xl leading-[38px] ${correct ? 'text-mint' : ''}`}>
          {title}
        </Heading>
        <OffsetMeter offset={take.offset} />
        <Text className="font-strong text-lg text-ink-soft">{describe(take)}</Text>
        {!correct && <CompareSounds state={state} question={question} send={send} take={take} />}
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
