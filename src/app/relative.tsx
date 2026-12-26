import { router } from 'expo-router';
import { Flag, Lock, Star } from '@/components/ui/icons';
import { type ComponentRef, useEffect, useRef } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SealBubble } from '@/components/Seal';
import { TopBar } from '@/components/TopBar';
import { Icon } from '@/components/ui/icon';
import { Heading, Text } from '@/components/ui/text';
import {
  currentLevel,
  isUnlocked,
  type Level,
  LEVELS,
  passedCount,
  type Stars,
  UNITS,
} from '@/core/levels';
import { useProgress } from '@/hooks/useProgress';
import { cn } from '@/lib/utils';

const UNIT_LOOKS = [
  { banner: 'bg-coral', edge: 'bg-coral-edge', seal: 'smile' },
  { banner: 'bg-ocean', edge: 'bg-ocean-edge', seal: 'listen' },
  { banner: 'bg-grape', edge: 'bg-grape-edge', seal: 'sing' },
] as const;

type ViewNode = ComponentRef<typeof View>;

/** How far each stop of the path sits from the middle, in pixels. */
const WINDING = [0, 56, 28, -36];

function LevelStop({
  level,
  stars,
  current,
  unlocked,
  look,
  onLayoutCurrent,
}: {
  level: Level;
  stars: Stars;
  current: boolean;
  unlocked: boolean;
  look: (typeof UNIT_LOOKS)[number];
  onLayoutCurrent: (node: ViewNode | null) => void;
}) {
  const note = level.introduces;
  const short = note === 'HIGH_DO' ? 'DO' : note;
  return (
    <View ref={current ? onLayoutCurrent : undefined} className="items-center gap-1.5">
      {current && (
        <View className="absolute -top-2 h-[100px] w-[100px] rounded-full bg-butter-soft" />
      )}
      <Pressable
        role="link"
        aria-label={`${level.title}, ${stars > 0 ? `${stars} of 3 stars` : unlocked ? 'ready' : 'locked'}`}
        disabled={!unlocked}
        onPress={() => router.push({ pathname: '/lesson/[id]', params: { id: level.id } })}
        className={cn(
          'group h-[84px] w-[84px] rounded-full outline-none web:focus-visible:ring-4 web:focus-visible:ring-sky-deep',
          unlocked ? look.edge : 'bg-line-edge'
        )}>
        <View
          className={cn(
            'h-[77px] w-[84px] items-center justify-center rounded-full',
            unlocked ? cn(look.banner, 'group-active:mt-[7px]') : 'bg-line'
          )}>
          {!unlocked ? (
            <Icon as={Lock} size={26} strokeWidth={2.75} className="text-ink-faint" />
          ) : note ? (
            <Text className="font-display text-2xl text-white">{short}</Text>
          ) : (
            <Icon as={Flag} size={30} strokeWidth={2.75} className="text-white" />
          )}
        </View>
      </Pressable>
      {stars > 0 ? (
        <View className="h-6 flex-row gap-0.5" aria-hidden>
          {[1, 2, 3].map((n) => (
            <Icon
              key={n}
              as={Star}
              size={18}
              strokeWidth={2.5}
              className={n <= stars ? 'text-butter' : 'text-line-edge'}
              fill={n <= stars ? '#FFC94D' : 'none'}
            />
          ))}
        </View>
      ) : (
        <Text className={cn('h-6 font-strong', unlocked ? 'text-ink' : 'text-ink-faint')}>
          {current ? 'Start' : level.title}
        </Text>
      )}
    </View>
  );
}

export default function RelativePitch() {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const save = useProgress();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const content = useRef<ViewNode>(null);
  const currentStop = useRef<ViewNode>(null);

  const stars = save?.stars ?? {};
  const current = currentLevel(stars);
  const passed = passedCount(stars);

  // Opens at the level that is next, like a bookmark.
  useEffect(() => {
    if (!save || !current || !currentStop.current || !content.current) return;
    currentStop.current.measureLayout(content.current, (_x, y) => {
      scroll.current?.scrollTo({ y: Math.max(0, y - height / 2), animated: false });
    });
  }, [save, current, height]);

  if (!save) return <View className="flex-1 bg-cream" />;

  return (
    <View className="flex-1 bg-cream" style={{ paddingTop: insets.top }}>
      <View className="mx-auto w-full max-w-xl px-5">
        <TopBar back="/" progress={passed / LEVELS.length} label="Levels passed" />
      </View>
      <ScrollView ref={scroll} className="flex-1">
        <View
          ref={content}
          className="mx-auto w-full max-w-xl gap-10 px-5 pt-3"
          style={{ paddingBottom: insets.bottom + 48 }}>
          <View className="-mb-3 flex-row items-end justify-between">
            <Heading className="text-3xl">Relative pitch</Heading>
            <Text className="font-strong text-ink-soft">
              {passed} of {LEVELS.length}
            </Text>
          </View>
          {UNITS.map((unit, u) => {
            const look = UNIT_LOOKS[u % UNIT_LOOKS.length]!;
            const side = u % 2 === 0 ? 1 : -1;
            return (
              <View key={unit.title} className="gap-8">
                <View className={cn('rounded-[24px]', look.edge)}>
                  <View className={cn('mb-1.5 gap-0.5 rounded-[24px] px-5 py-4', look.banner)}>
                    <Heading className="text-white">{unit.title}</Heading>
                    <Text className="text-white">{unit.subtitle}</Text>
                  </View>
                </View>
                <View className="items-center gap-5">
                  {unit.levels.map((level, i) => (
                    <View
                      key={level.id}
                      style={{ transform: [{ translateX: side * WINDING[i % WINDING.length]! }] }}>
                      <LevelStop
                        level={level}
                        stars={stars[level.id] ?? 0}
                        current={level === current}
                        unlocked={isUnlocked(level, stars)}
                        look={look}
                        onLayoutCurrent={(node) => {
                          currentStop.current = node;
                        }}
                      />
                    </View>
                  ))}
                  <View
                    className="absolute top-32"
                    style={side === 1 ? { left: 0 } : { right: 0 }}
                    pointerEvents="none">
                    <SealBubble mood={look.seal} size={108} />
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}
