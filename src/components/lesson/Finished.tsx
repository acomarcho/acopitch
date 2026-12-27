import { Star } from '@/components/ui/icons';
import { View } from 'react-native';

import { SealBubble } from '@/components/Seal';
import { Button, QuietButton } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { StepHeading, Text } from '@/components/ui/text';
import type { SharedPhase } from '@/services/Session';

const TITLES = ['Almost there', 'Level passed', 'Nice ears!', 'Perfect ears!'] as const;

export function Finished({
  result,
  onRestart,
  onDone,
}: {
  result: Extract<SharedPhase, { _tag: 'Finished' }>;
  onRestart: () => void;
  onDone: () => void;
}) {
  const { stars, correct, total } = result;
  const passed = stars > 0;
  return (
    <View className="grow gap-6">
      <View className="grow items-center justify-center gap-6">
        <View className="flex-row items-end gap-2" role="img" aria-label={`${stars} of 3 stars`}>
          {[1, 2, 3].map((n) => (
            <View key={n} className={n === 2 ? 'mb-4' : ''}>
              <Icon
                as={Star}
                size={n === 2 ? 72 : 56}
                strokeWidth={2}
                className={n <= stars ? 'text-butter' : 'text-line-edge'}
                fill={n <= stars ? '#FFC94D' : '#F7EFE8'}
              />
            </View>
          ))}
        </View>
        <SealBubble mood={passed ? 'sing' : 'sleep'} />
        <View className="items-center gap-2">
          <StepHeading className="text-4xl leading-[44px]">{TITLES[stars]}</StepHeading>
          <Text className="text-lg text-ink-soft">
            {correct} of {total} on the first try
          </Text>
          {!passed && <Text className="text-ink-soft">Get half of them to move on</Text>}
        </View>
      </View>
      <View className="gap-2">
        <Button variant={passed ? 'good' : 'primary'} onPress={passed ? onDone : onRestart}>
          <Text>{passed ? 'Continue' : 'Try again'}</Text>
        </Button>
        <QuietButton onPress={passed ? onRestart : onDone}>
          <Text>{passed ? 'Play again' : 'Back to levels'}</Text>
        </QuietButton>
      </View>
    </View>
  );
}
