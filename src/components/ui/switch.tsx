import type { LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/** A setting that is on or off. The whole row can be tapped. */
export function Switch({
  icon,
  label,
  on,
  onChange,
}: {
  icon: LucideIcon;
  label: string;
  on: boolean;
  onChange: () => void;
}) {
  return (
    <Pressable
      role="switch"
      aria-label={label}
      aria-checked={on}
      onPress={onChange}
      className="min-h-[60px] flex-row items-center gap-3 rounded-[22px] border-2 border-line bg-white px-5 outline-none web:focus-visible:ring-4 web:focus-visible:ring-sky-deep">
      <Icon as={icon} strokeWidth={2.5} className={on ? 'text-ocean' : 'text-ink-faint'} />
      <Text className="flex-1 font-display text-xl">{label}</Text>
      <View
        className={cn(
          'h-8 w-14 justify-center rounded-full px-1 web:transition-colors',
          on ? 'bg-ocean' : 'bg-line-edge'
        )}>
        <View
          className={cn(
            'h-6 w-6 rounded-full bg-white web:transition-transform',
            on ? 'translate-x-6' : 'translate-x-0'
          )}
        />
      </View>
    </Pressable>
  );
}
