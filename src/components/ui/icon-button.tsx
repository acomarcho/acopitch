import type { LucideIcon } from 'lucide-react-native';
import * as React from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';

/** A small square button for the top bar. Lights up while `lit`. */
export function IconButton({
  icon,
  lit = false,
  iconClassName,
  ...props
}: Omit<React.ComponentProps<typeof Pressable>, 'children' | 'className'> & {
  icon: LucideIcon;
  lit?: boolean;
  iconClassName?: string;
}) {
  return (
    <Pressable
      role="button"
      className={cn(
        'group rounded-2xl outline-none web:focus-visible:ring-4 web:focus-visible:ring-sky-deep',
        lit ? 'bg-butter-edge' : 'bg-line-edge'
      )}
      {...props}>
      <View
        className={cn(
          'mb-[3px] h-11 w-11 items-center justify-center rounded-2xl border-2 group-active:mb-0 group-active:mt-[3px]',
          lit ? 'border-butter bg-butter' : 'border-line bg-white'
        )}>
        <Icon as={icon} size={22} strokeWidth={2.75} className={iconClassName} />
      </View>
    </Pressable>
  );
}
