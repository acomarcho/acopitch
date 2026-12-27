import { View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Check, Music, X } from '@/components/ui/icons';
import { cn } from '@/lib/utils';

export type Slot = 'empty' | 'playing' | 'kept' | 'right' | 'wrong';

const LOOKS = {
  empty: { box: 'border-dashed border-line-edge', icon: undefined, color: '' },
  playing: { box: 'border-grape bg-grape', icon: Music, color: 'text-white' },
  kept: { box: 'border-grape-soft bg-grape-soft', icon: Music, color: 'text-grape' },
  right: { box: 'border-mint-soft bg-mint-soft', icon: Check, color: 'text-mint' },
  wrong: { box: 'border-coral-soft bg-coral-soft', icon: X, color: 'text-coral' },
} as const;

/** One box for each note of a round. */
export function NoteSlots({
  slots,
  size = 'normal',
  label,
}: {
  slots: ReadonlyArray<Slot>;
  size?: 'normal' | 'small';
  label?: string;
}) {
  const small = size === 'small';
  return (
    <View
      className={cn('flex-row', small ? 'gap-1.5' : 'gap-3')}
      {...(label ? { role: 'img' as const, 'aria-label': label } : { 'aria-hidden': true })}>
      {slots.map((slot, i) => {
        const { box, icon, color } = LOOKS[slot];
        return (
          <View
            key={i}
            className={cn(
              'items-center justify-center border-2 web:transition-colors',
              small ? 'h-10 w-10 rounded-[14px]' : 'h-16 w-16 rounded-[20px]',
              box
            )}>
            {icon && <Icon as={icon} size={small ? 18 : 28} strokeWidth={3} className={color} />}
          </View>
        );
      })}
    </View>
  );
}
