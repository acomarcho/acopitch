import { type Href, router } from 'expo-router';
import { ChevronLeft, X } from '@/components/ui/icons';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { ProgressBar } from '@/components/ProgressBar';
import { Icon } from '@/components/ui/icon';

export function TopBar({
  back,
  leave = false,
  progress,
  label,
  children,
}: {
  back: Href;
  /** Shows a cross, for screens you quit rather than step back from. */
  leave?: boolean;
  progress: number;
  label: string;
  /** Goes to the right of the progress bar. */
  children?: ReactNode;
}) {
  return (
    <View className="h-16 flex-row items-center gap-3">
      <Pressable
        role="button"
        aria-label={leave ? 'Quit lesson' : 'Back'}
        onPress={() => router.dismissTo(back)}
        className="-ml-2 h-12 w-12 items-center justify-center rounded-2xl outline-none active:bg-ink/10 web:hover:bg-ink/5 web:focus-visible:ring-4 web:focus-visible:ring-sky-deep">
        <Icon as={leave ? X : ChevronLeft} size={26} strokeWidth={2.75} className="text-ink-soft" />
      </Pressable>
      <ProgressBar value={progress} label={label} className="flex-1" />
      {children}
    </View>
  );
}
