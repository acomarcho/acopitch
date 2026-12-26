import { Pressable, View } from 'react-native';

import { Seal, type SealOutfit } from '@/components/Seal';
import { Icon } from '@/components/ui/icon';
import { Check } from '@/components/ui/icons';
import { Text } from '@/components/ui/text';
import { type Voice, VOICES } from '@/core/music';
import { setVoice } from '@/hooks/useProgress';
import { cn } from '@/lib/utils';

const OPTIONS: ReadonlyArray<{ voice: Voice; outfit: SealOutfit }> = [
  { voice: 'low', outfit: 'bow-tie' },
  { voice: 'high', outfit: 'bow' },
];

/** Keeps every note of the lessons inside a range the student can hum. */
export function VoicePicker({ voice }: { voice: Voice | undefined }) {
  return (
    <View className="gap-3">
      <Text className="font-strong text-ink-soft">Your voice</Text>
      <View role="group" aria-label="Your voice" className="flex-row gap-3">
        {OPTIONS.map(({ voice: option, outfit }) => {
          const { name, range } = VOICES[option];
          const chosen = voice === option;
          return (
            <Pressable
              key={option}
              role="button"
              aria-label={`${name}, ${range}`}
              aria-pressed={chosen}
              onPress={() => setVoice(option)}
              className={cn(
                'group flex-1 rounded-[24px] outline-none web:focus-visible:ring-4 web:focus-visible:ring-sky-deep',
                chosen ? 'bg-ocean' : 'bg-line-edge'
              )}>
              <View
                className={cn(
                  'mb-[5px] items-center gap-2 rounded-[24px] border-2 px-3 pb-3 pt-4 group-active:mb-0 group-active:mt-[5px]',
                  chosen ? 'border-ocean bg-ocean-soft' : 'border-line bg-white'
                )}>
                <View
                  className={cn(
                    'h-20 w-20 items-center justify-end overflow-hidden rounded-full border-[3px]',
                    chosen ? 'border-sky-deep bg-sky-deep' : 'border-sky bg-sky'
                  )}>
                  <Seal width={68} outfit={outfit} />
                </View>
                <View className="items-center">
                  <Text className={cn('font-display text-xl', chosen ? 'text-ocean' : 'text-ink')}>
                    {name}
                  </Text>
                  <Text className={cn('text-sm', chosen ? 'text-ocean' : 'text-ink-faint')}>
                    {range}
                  </Text>
                </View>
                {chosen && (
                  <View className="absolute right-2.5 top-2.5 h-6 w-6 items-center justify-center rounded-full bg-ocean">
                    <Icon as={Check} size={14} strokeWidth={4} className="text-white" />
                  </View>
                )}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
