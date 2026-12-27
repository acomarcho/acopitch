import { View } from 'react-native';

import { HoldRing } from '@/components/lesson/HoldRing';
import { StepHeading, Text } from '@/components/ui/text';

/** Between two rounds: a tune washes the last notes out of the ears. */
export function CleaningUp({ progress }: { progress: number }) {
  return (
    <View className="grow gap-5">
      <View className="items-center pt-2">
        <StepHeading className="text-center text-4xl leading-[44px]">
          Cleaning your ears
        </StepHeading>
      </View>
      <View className="grow items-center justify-center gap-4 py-2">
        <HoldRing progress={progress} mood="wash" label="How clean your ears are" />
        <Text aria-live="polite" className="font-strong text-lg text-ink-soft">
          {progress < 1 ? 'Let the old notes go' : 'All clean'}
        </Text>
      </View>
      {/* As high as the button below the other rounds, so the seal does not jump. */}
      <View className="min-h-12" />
    </View>
  );
}
