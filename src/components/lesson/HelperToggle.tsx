import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Lightbulb } from '@/components/ui/icons';
import { setHelper, useProgress } from '@/hooks/useProgress';
import { cn } from '@/lib/utils';

/** Turns the live arrow and the scale button on or off, also for later lessons. */
export function HelperToggle() {
  const on = useProgress()?.helper ?? false;
  return (
    <Pressable
      role="button"
      aria-label="Helper"
      aria-pressed={on}
      onPress={() => setHelper(!on)}
      className={cn(
        'group rounded-2xl outline-none web:focus-visible:ring-4 web:focus-visible:ring-sky-deep',
        on ? 'bg-butter-edge' : 'bg-line-edge'
      )}>
      <View
        className={cn(
          'mb-[3px] h-11 w-11 items-center justify-center rounded-2xl border-2 group-active:mb-0 group-active:mt-[3px]',
          on ? 'border-butter bg-butter' : 'border-line bg-white'
        )}>
        <Icon
          as={Lightbulb}
          size={22}
          strokeWidth={2.75}
          className={on ? 'text-ink' : 'text-ink-faint'}
        />
      </View>
    </Pressable>
  );
}
