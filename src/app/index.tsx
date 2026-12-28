import type { LucideIcon } from 'lucide-react-native';
import { AudioLines, Brain, Layers, MoveVertical, Music, TrendingUp } from '@/components/ui/icons';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBanner } from '@/components/AppBanner';
import { Seal } from '@/components/Seal';
import { TrainerCard } from '@/components/TrainerCard';
import { VoicePicker } from '@/components/VoicePicker';
import { Icon } from '@/components/ui/icon';
import { Heading, Text } from '@/components/ui/text';
import { GUESS_LEVELS } from '@/core/guess';
import { LEVELS } from '@/core/levels';
import { STAGES } from '@/core/memory';
import { useProgress } from '@/hooks/useProgress';

/** Notes floating in the sky behind the seal. */
const FLOATING = [
  { note: 'DO', className: 'left-[6%] top-[44%] text-4xl' },
  { note: 'RE', className: 'left-[17%] top-[74%] text-2xl' },
  { note: 'MI', className: 'left-[24%] top-[46%] text-xl' },
  { note: 'FA', className: 'right-[25%] top-[47%] text-2xl' },
  { note: 'SO', className: 'right-[15%] top-[73%] text-3xl' },
  { note: 'LA', className: 'right-[6%] top-[42%] text-xl' },
];

const COMING_SOON: ReadonlyArray<{ title: string; icon: LucideIcon }> = [
  { title: 'Intervals', icon: MoveVertical },
  { title: 'Chords', icon: Layers },
  { title: 'Scales', icon: TrendingUp },
];

export default function Home() {
  const insets = useSafeAreaInsets();
  const save = useProgress();
  const stars = save?.stars ?? {};

  return (
    <ScrollView className="flex-1 bg-cream" contentContainerClassName="grow">
      <AppBanner />
      <View className="h-[330px] items-center bg-sky" style={{ paddingTop: insets.top + 44 }}>
        <View className="absolute inset-0 mx-auto w-full max-w-3xl" aria-hidden>
          {FLOATING.map(({ note, className }) => (
            <Text key={note} className={`absolute font-display text-ocean opacity-30 ${className}`}>
              {note}
            </Text>
          ))}
        </View>
        <Heading className="text-[40px] leading-[48px]">Ready to hum?</Heading>
        <View className="flex-1" />
        <View className="mb-5">
          <Seal mood="sing" width={210} />
        </View>
      </View>

      <View
        className="-mt-8 grow rounded-t-[36px] bg-cream px-5 pt-8"
        style={{ paddingBottom: insets.bottom + 32 }}>
        <View className="mx-auto w-full max-w-xl gap-8">
          <VoicePicker voice={save?.voice} />

          <View className="gap-4">
            <TrainerCard
              title="Pitch memory"
              subtitle="Hear it, keep it, hum it"
              icon={Brain}
              look="grape"
              href="/memory"
              levels={STAGES}
              stars={stars}
            />
            <TrainerCard
              title="Relative pitch"
              subtitle="Hear DO, find the rest"
              icon={AudioLines}
              look="coral"
              href="/relative"
              levels={LEVELS}
              stars={stars}
            />
            <TrainerCard
              title="Perfect pitch"
              subtitle="Hear a note, name it"
              icon={Music}
              look="ocean"
              href="/guess"
              levels={GUESS_LEVELS}
              stars={stars}
            />
          </View>

          <View className="gap-3">
            <Text className="font-strong text-ink-soft">Coming soon</Text>
            <View className="flex-row gap-3">
              {COMING_SOON.map(({ title, icon }) => (
                <View
                  key={title}
                  className="flex-1 items-center gap-2 rounded-[22px] border-2 border-line py-4">
                  <Icon as={icon} className="text-ink-faint" />
                  <Text className="font-strong text-ink-faint">{title}</Text>
                </View>
              ))}
            </View>
          </View>

          <Text className="text-center text-xs text-ink-faint">
            Piano by Alexander Holm, CC BY 3.0
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}
