import { View } from 'react-native';

import { SealBubble } from '@/components/Seal';
import { Button, QuietButton } from '@/components/ui/button';
import { StepHeading, Text } from '@/components/ui/text';
import type { Send } from '@/hooks/useLesson';
import type { MicError, SoundFailed } from '@/services/errors';
import { LessonEvent } from '@/services/Lesson';

const MESSAGES: Record<(MicError | SoundFailed)['_tag'], { title: string; hint: string }> = {
  MicBlocked: {
    title: "I'm not allowed to listen",
    hint: 'Allow the microphone for acopitch in your settings, then try again.',
  },
  MicMissing: {
    title: "I can't find a microphone",
    hint: 'Plug one in, or pick the sounds instead.',
  },
  MicFailed: { title: 'The microphone stopped', hint: 'Another app may be using it.' },
  SoundFailed: {
    title: "I can't play sound",
    hint: 'Check your speaker or headphones, then try again.',
  },
};

export function Trouble({ error, send }: { error: MicError | SoundFailed; send: Send }) {
  const { title, hint } = MESSAGES[error._tag];
  return (
    <View className="grow gap-6">
      <View className="grow items-center justify-center gap-6">
        <SealBubble mood="think" />
        <View className="items-center gap-2">
          <StepHeading className="text-center text-3xl leading-[38px]">{title}</StepHeading>
          <Text className="max-w-xs text-center text-ink-soft">{hint}</Text>
        </View>
      </View>
      <View className="gap-2">
        <Button onPress={() => send(LessonEvent.TryAgain())}>
          <Text>Try again</Text>
        </Button>
        {error._tag !== 'SoundFailed' && (
          <QuietButton onPress={() => send(LessonEvent.ChangeMode({ mode: 'pick' }))}>
            <Text>Pick sounds instead</Text>
          </QuietButton>
        )}
      </View>
    </View>
  );
}
