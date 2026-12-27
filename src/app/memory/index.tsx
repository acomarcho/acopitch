import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NoteSlots } from '@/components/memory/NoteSlots';
import { SealBubble } from '@/components/Seal';
import { StarRow } from '@/components/StarRow';
import { TopBar } from '@/components/TopBar';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Lock, Music } from '@/components/ui/icons';
import { Switch } from '@/components/ui/switch';
import { Heading, Text } from '@/components/ui/text';
import { currentLevel, isUnlocked, passedCount, type Stars } from '@/core/levels';
import { MELODY_SECONDS, type Stage, STAGES } from '@/core/memory';
import { setMelody, setMelodySeconds, useProgress } from '@/hooks/useProgress';
import { cn } from '@/lib/utils';

function StageCard({
  stage,
  stars,
  current,
  unlocked,
}: {
  stage: Stage;
  stars: Stars;
  current: boolean;
  unlocked: boolean;
}) {
  return (
    <Pressable
      role="link"
      aria-label={`${stage.title}, ${stars > 0 ? `${stars} of 3 stars` : unlocked ? 'ready' : 'locked'}`}
      disabled={!unlocked}
      onPress={() => router.push({ pathname: '/memory/[id]', params: { id: stage.id } })}
      className={cn(
        'group rounded-[24px] outline-none web:focus-visible:ring-4 web:focus-visible:ring-sky-deep',
        current ? 'bg-grape-edge' : 'bg-line-edge'
      )}>
      <View
        className={cn(
          'mb-[5px] min-h-[88px] flex-row items-center justify-between rounded-[24px] border-2 px-5 py-4',
          current ? 'border-grape bg-grape' : 'border-line bg-white',
          unlocked && 'group-active:mb-0 group-active:mt-[5px]'
        )}>
        <View className="gap-0.5">
          <Heading className={current ? 'text-white' : unlocked ? 'text-ink' : 'text-ink-faint'}>
            {stage.title}
          </Heading>
          {stars > 0 && <StarRow stars={stars} />}
          {current && <Text className="text-white">Start</Text>}
        </View>
        {unlocked ? (
          <NoteSlots size="small" slots={Array.from({ length: stage.count }, () => 'kept')} />
        ) : (
          <Icon as={Lock} size={24} strokeWidth={2.75} className="text-ink-faint" />
        )}
      </View>
    </Pressable>
  );
}

export default function PitchMemory() {
  const insets = useSafeAreaInsets();
  const save = useProgress();
  if (!save) return <View className="flex-1 bg-cream" />;

  const { stars, melodySeconds = MELODY_SECONDS[0], melody = true } = save;
  const passed = passedCount(STAGES, stars);
  return (
    <View className="flex-1 bg-cream" style={{ paddingTop: insets.top }}>
      <View className="mx-auto w-full max-w-xl px-5">
        <TopBar back="/" progress={passed / STAGES.length} label="Stages passed" />
      </View>
      <ScrollView className="flex-1">
        <View
          className="mx-auto w-full max-w-xl gap-10 px-5 pt-3"
          style={{ paddingBottom: insets.bottom + 48 }}>
          <View className="flex-row items-end justify-between">
            <Heading className="text-3xl">Pitch memory</Heading>
            <Text className="font-strong text-ink-soft">
              {passed} of {STAGES.length}
            </Text>
          </View>

          <View className="items-center">
            <SealBubble mood="listen" size={148} />
          </View>

          <View className="gap-4">
            {STAGES.map((stage) => (
              <StageCard
                key={stage.id}
                stage={stage}
                stars={stars[stage.id] ?? 0}
                current={stage === currentLevel(STAGES, stars)}
                unlocked={isUnlocked(STAGES, stage, stars)}
              />
            ))}
          </View>

          <View className="gap-6">
            <View className="gap-3">
              <Text className="font-strong text-ink-soft">Note waiting time</Text>
              <View role="group" aria-label="Note waiting time" className="flex-row gap-3">
                {MELODY_SECONDS.map((seconds) => (
                  <Button
                    key={seconds}
                    className="flex-1"
                    variant={seconds === melodySeconds ? 'selected' : 'plain'}
                    aria-pressed={seconds === melodySeconds}
                    onPress={() => setMelodySeconds(seconds)}>
                    <Text>{seconds} seconds</Text>
                  </Button>
                ))}
              </View>
            </View>
            <Switch
              icon={Music}
              label="Waiting melody"
              on={melody}
              onChange={() => setMelody(!melody)}
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
