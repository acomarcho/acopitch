import { router } from 'expo-router';
import type { LucideIcon } from 'lucide-react-native';
import { AudioLines, Layers, MoveVertical, Music, TrendingUp } from '@/components/ui/icons';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBanner } from '@/components/AppBanner';
import { Seal } from '@/components/Seal';
import { VoicePicker } from '@/components/VoicePicker';
import { Icon } from '@/components/ui/icon';
import { Heading, Text } from '@/components/ui/text';
import { LEVELS, passedCount } from '@/core/levels';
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
  { title: 'Perfect pitch', icon: Music },
  { title: 'Intervals', icon: MoveVertical },
  { title: 'Chords', icon: Layers },
  { title: 'Scales', icon: TrendingUp },
];

export default function Home() {
  const insets = useSafeAreaInsets();
  const save = useProgress();
  const passed = passedCount(save?.stars ?? {});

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

          <Pressable
            role="link"
            aria-label="Relative pitch"
            onPress={() => router.push('/relative')}
            className="group rounded-[28px] bg-coral-edge outline-none web:focus-visible:ring-4 web:focus-visible:ring-sky-deep">
            <View className="mb-1.5 flex-row items-center gap-4 rounded-[28px] bg-coral p-5 group-active:mb-0 group-active:mt-1.5">
              <View className="h-16 w-16 items-center justify-center rounded-[20px] bg-white">
                <Icon as={AudioLines} size={32} strokeWidth={2.5} className="text-coral" />
              </View>
              <View className="flex-1 gap-0.5">
                <Heading className="text-white">Relative pitch</Heading>
                <Text className="text-white">Hear DO, find the rest</Text>
                <View className="mt-2 flex-row items-center gap-3">
                  <View className="h-2.5 flex-1 overflow-hidden rounded-full bg-coral-edge">
                    <View
                      className="h-full rounded-full bg-white"
                      style={{ width: `${(passed / LEVELS.length) * 100}%` }}
                    />
                  </View>
                  <Text className="font-strong text-sm text-white">
                    {passed}/{LEVELS.length}
                  </Text>
                </View>
              </View>
            </View>
          </Pressable>

          <View className="gap-3">
            <Text className="font-strong text-ink-soft">Coming soon</Text>
            <View className="flex-row flex-wrap gap-3">
              {COMING_SOON.map(({ title, icon }) => (
                <View
                  key={title}
                  className="min-w-[46%] flex-1 flex-row items-center gap-3 rounded-[22px] border-2 border-line px-4 py-4">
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
