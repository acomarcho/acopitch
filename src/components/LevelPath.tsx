import { type Href, router } from 'expo-router';
import { type ComponentRef, type ReactNode, useEffect, useRef } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SealBubble } from '@/components/Seal';
import { StarRow } from '@/components/StarRow';
import { TopBar } from '@/components/TopBar';
import { Icon } from '@/components/ui/icon';
import { Lock } from '@/components/ui/icons';
import { Heading, Text } from '@/components/ui/text';
import { currentLevel, isUnlocked, passedCount, type Stars } from '@/core/levels';
import { useProgress } from '@/hooks/useProgress';
import { cn } from '@/lib/utils';

const LOOKS = {
  coral: { banner: 'bg-coral', edge: 'bg-coral-edge' },
  ocean: { banner: 'bg-ocean', edge: 'bg-ocean-edge' },
  grape: { banner: 'bg-grape', edge: 'bg-grape-edge' },
  mint: { banner: 'bg-mint', edge: 'bg-mint-edge' },
} as const;
type Look = keyof typeof LOOKS;
const SEALS = ['smile', 'listen', 'sing'] as const;

interface PathLevel {
  readonly id: string;
  readonly title: string;
}

interface PathUnit<L extends PathLevel> {
  readonly title: string;
  readonly subtitle: string;
  readonly levels: ReadonlyArray<L>;
}

type ViewNode = ComponentRef<typeof View>;

/** How far each stop of the path sits from the middle, in pixels. */
const WINDING = [0, 56, 28, -36];

function LevelStop({
  title,
  stars,
  current,
  unlocked,
  look,
  href,
  onLayoutCurrent,
  children,
}: {
  title: string;
  stars: Stars;
  current: boolean;
  unlocked: boolean;
  look: Look;
  href: Href;
  onLayoutCurrent: (node: ViewNode | null) => void;
  children: ReactNode;
}) {
  const { banner, edge } = LOOKS[look];
  return (
    <View ref={current ? onLayoutCurrent : undefined} className="items-center gap-1.5">
      {current && (
        <View className="absolute -top-2 h-[100px] w-[100px] rounded-full bg-butter-soft" />
      )}
      <Pressable
        role="link"
        aria-label={`${title}, ${stars > 0 ? `${stars} of 3 stars` : unlocked ? 'ready' : 'locked'}`}
        disabled={!unlocked}
        onPress={() => router.push(href)}
        className={cn(
          'group h-[84px] w-[84px] rounded-full outline-none web:focus-visible:ring-4 web:focus-visible:ring-sky-deep',
          unlocked ? edge : 'bg-line-edge'
        )}>
        <View
          className={cn(
            'h-[77px] w-[84px] items-center justify-center rounded-full',
            unlocked ? cn(banner, 'group-active:mt-[7px]') : 'bg-line'
          )}>
          {unlocked ? (
            children
          ) : (
            <Icon as={Lock} size={26} strokeWidth={2.75} className="text-ink-faint" />
          )}
        </View>
      </Pressable>
      {stars > 0 ? (
        <StarRow stars={stars} />
      ) : (
        <Text className={cn('h-6 font-strong', unlocked ? 'text-ink' : 'text-ink-faint')}>
          {current ? 'Start' : title}
        </Text>
      )}
    </View>
  );
}

/** The page of a trainer: every level as a stop on a winding path, grouped in units. */
export function LevelPath<L extends PathLevel>({
  title,
  units,
  looks,
  hrefOf,
  children,
}: {
  title: string;
  units: ReadonlyArray<PathUnit<L>>;
  /** The colours of the units, over and over. */
  looks: readonly [Look, ...Array<Look>];
  hrefOf: (level: L) => Href;
  /** What an open stop shows. */
  children: (level: L) => ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const save = useProgress();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const content = useRef<ViewNode>(null);
  const currentStop = useRef<ViewNode>(null);

  const levels = units.flatMap((unit) => unit.levels);
  const stars = save?.stars ?? {};
  const current = currentLevel(levels, stars);
  const passed = passedCount(levels, stars);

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
        <TopBar back="/" progress={passed / levels.length} label="Levels passed" />
      </View>
      <ScrollView ref={scroll} className="flex-1">
        <View
          ref={content}
          className="mx-auto w-full max-w-xl gap-10 px-5 pt-3"
          style={{ paddingBottom: insets.bottom + 48 }}>
          <View className="-mb-3 flex-row items-end justify-between">
            <Heading className="text-3xl">{title}</Heading>
            <Text className="font-strong text-ink-soft">
              {passed} of {levels.length}
            </Text>
          </View>
          {units.map((unit, u) => {
            const look = looks[u % looks.length]!;
            const { banner, edge } = LOOKS[look];
            const side = u % 2 === 0 ? 1 : -1;
            return (
              <View key={unit.title} className="gap-8">
                <View className={cn('rounded-[24px]', edge)}>
                  <View className={cn('mb-1.5 gap-0.5 rounded-[24px] px-5 py-4', banner)}>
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
                        title={level.title}
                        href={hrefOf(level)}
                        stars={stars[level.id] ?? 0}
                        current={level === current}
                        unlocked={isUnlocked(levels, level, stars)}
                        look={look}
                        onLayoutCurrent={(node) => {
                          currentStop.current = node;
                        }}>
                        {children(level)}
                      </LevelStop>
                    </View>
                  ))}
                  <View
                    className="absolute top-32"
                    style={side === 1 ? { left: 0 } : { right: 0 }}
                    pointerEvents="none">
                    <SealBubble mood={SEALS[u % SEALS.length]!} size={108} />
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
