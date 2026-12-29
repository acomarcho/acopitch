import * as Option from 'effect/Option';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Volume2 } from '@/components/ui/icons';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/** Numbered sounds to choose from, for when the student can't or doesn't have to hum. */
export function SoundOptions({
  options,
  picked,
  playing,
  disabled,
  answer,
  onPick,
}: {
  options: ReadonlyArray<number>;
  picked: ReadonlyArray<number>;
  playing: Option.Option<number>;
  disabled?: boolean;
  /** Set once the student answered: colours their sound and the right one. */
  answer?: { readonly picked: number; readonly right: number } | undefined;
  onPick: (pitch: number) => void;
}) {
  return (
    <View role="group" aria-label="Sounds" className="w-full flex-row flex-wrap gap-3">
      {options.map((pitch, i) => {
        const right = pitch === answer?.right;
        const wrong = pitch === answer?.picked && !right;
        const selected = picked.includes(pitch);
        const filled = selected || right || wrong;
        return (
          <Button
            key={pitch}
            aria-pressed={selected}
            aria-label={`Sound ${i + 1}${right ? ', the right one' : wrong ? ', your answer' : ''}`}
            variant={right ? 'good' : wrong ? 'primary' : selected ? 'selected' : 'plain'}
            disabled={disabled}
            className={cn('flex-1', options.length % 3 === 0 ? 'min-w-[30%]' : 'min-w-[46%]')}
            faceClassName="min-h-[84px]"
            onPress={() => onPick(pitch)}>
            <Icon
              as={Volume2}
              size={26}
              strokeWidth={2.5}
              className={
                filled
                  ? Option.contains(playing, pitch)
                    ? 'text-butter'
                    : 'text-white'
                  : 'text-ocean'
              }
            />
            <Text className="text-2xl">{i + 1}</Text>
          </Button>
        );
      })}
    </View>
  );
}
