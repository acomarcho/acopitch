import { View } from 'react-native';

import { cn } from '@/lib/utils';

export function ProgressBar({
  value,
  label,
  className,
}: {
  /** From 0 to 1. */
  value: number;
  label: string;
  className?: string;
}) {
  return (
    <View
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
      className={cn('h-3.5 overflow-hidden rounded-full bg-ink/10', className)}>
      <View
        className="h-full rounded-full bg-coral web:transition-all web:duration-300"
        style={{ width: `${value * 100}%` }}
      />
    </View>
  );
}
