import { type Href, router } from 'expo-router';
import type { LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Heading, Text } from '@/components/ui/text';
import { passedCount, type StarsByLevel } from '@/core/levels';
import { cn } from '@/lib/utils';

const LOOKS = {
  coral: { face: 'bg-coral', edge: 'bg-coral-edge', icon: 'text-coral' },
  ocean: { face: 'bg-ocean', edge: 'bg-ocean-edge', icon: 'text-ocean' },
  grape: { face: 'bg-grape', edge: 'bg-grape-edge', icon: 'text-grape' },
} as const;

/** Opens a trainer from the front page, and shows how much of it is done. */
export function TrainerCard({
  title,
  subtitle,
  icon,
  look,
  href,
  levels,
  stars,
}: {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  look: keyof typeof LOOKS;
  href: Href;
  levels: ReadonlyArray<{ readonly id: string }>;
  stars: StarsByLevel;
}) {
  const { face, edge, icon: iconColor } = LOOKS[look];
  const passed = passedCount(levels, stars);
  return (
    <Pressable
      role="link"
      aria-label={title}
      onPress={() => router.push(href)}
      className={cn(
        'group rounded-[28px] outline-none web:focus-visible:ring-4 web:focus-visible:ring-sky-deep',
        edge
      )}>
      <View
        className={cn(
          'mb-1.5 flex-row items-center gap-4 rounded-[28px] p-5 group-active:mb-0 group-active:mt-1.5',
          face
        )}>
        <View className="h-16 w-16 items-center justify-center rounded-[20px] bg-white">
          <Icon as={icon} size={32} strokeWidth={2.5} className={iconColor} />
        </View>
        <View className="flex-1 gap-0.5">
          <Heading className="text-white">{title}</Heading>
          <Text className="text-white">{subtitle}</Text>
          <View className="mt-2 flex-row items-center gap-3">
            <View className={cn('h-2.5 flex-1 overflow-hidden rounded-full', edge)}>
              <View
                className="h-full rounded-full bg-white"
                style={{ width: `${(passed / levels.length) * 100}%` }}
              />
            </View>
            <Text className="font-strong text-sm text-white">
              {passed}/{levels.length}
            </Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}
