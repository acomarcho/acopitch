import type { LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { Tooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

/** A setting that is on or off. The whole row can be tapped, except for the question mark. */
export function Switch({
  icon,
  label,
  hint,
  on,
  onChange,
}: {
  icon: LucideIcon;
  label: string;
  /** Explains the setting when the student asks for it. */
  hint: string;
  on: boolean;
  onChange: () => void;
}) {
  const [pressed, setPressed] = useState(false);
  return (
    <View className="rounded-[24px] bg-line-edge">
      {/* Lies under the row instead of around it, so the question mark is a button of its own. */}
      <Pressable
        role="switch"
        aria-label={label}
        aria-checked={on}
        onPress={onChange}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        className="absolute inset-0 rounded-[24px] outline-none web:focus-visible:ring-4 web:focus-visible:ring-sky-deep"
      />
      <View
        pointerEvents="box-none"
        className={cn(
          'min-h-[72px] flex-row items-center gap-3 rounded-[24px] border-2 border-line bg-white px-5 py-4',
          pressed ? 'mt-[5px]' : 'mb-[5px]'
        )}>
        <View pointerEvents="none" className="flex-row items-center gap-3">
          <Icon as={icon} strokeWidth={2.5} className={on ? 'text-ocean' : 'text-ink-faint'} />
          <Text className="font-display text-xl">{label}</Text>
        </View>
        <Tooltip about={label}>{hint}</Tooltip>
        <View
          pointerEvents="none"
          className={cn(
            'ml-auto h-9 w-16 justify-center rounded-full px-1 web:transition-colors',
            on ? 'bg-ocean' : 'bg-line-edge'
          )}>
          <View
            className={cn(
              'h-7 w-7 rounded-full bg-white web:transition-transform',
              on ? 'translate-x-7' : 'translate-x-0'
            )}
          />
        </View>
      </View>
    </View>
  );
}
