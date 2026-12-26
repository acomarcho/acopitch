import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import { NOTES, type Note, SCALE } from '@/core/music';
import { cn } from '@/lib/utils';

/** The scale as a staircase, so the student sees how far the asked note is above DO. */
export function ScaleSteps({
  target,
  playing,
}: {
  target?: Note | undefined;
  /** The step that is sounding right now. */
  playing?: Note | undefined;
}) {
  return (
    <View
      role="img"
      aria-label={
        target
          ? `The scale. ${NOTES[target].name} is step ${SCALE.indexOf(target) + 1} of 8.`
          : 'The scale'
      }
      className="h-28 w-full max-w-sm flex-row items-end gap-1.5">
      {SCALE.map((note, i) => {
        const isDo = note === 'DO';
        const isTarget = note === target;
        const marked = isDo || isTarget;
        return (
          <View key={note} className="flex-1 items-center gap-1">
            {marked && (
              <Text className={cn('font-display text-sm', isDo ? 'text-ocean' : 'text-coral')}>
                {isDo || note === 'HIGH_DO' ? 'DO' : note}
              </Text>
            )}
            <View
              className={cn(
                'w-full rounded-xl web:transition-colors',
                isDo
                  ? 'bg-sky-deep'
                  : isTarget
                    ? 'border-2 border-dashed border-coral bg-coral-soft'
                    : 'bg-ink/[0.07]',
                playing === note && (isDo ? 'bg-ocean' : 'border-solid bg-coral')
              )}
              style={{ height: 22 + i * 8 }}
            />
          </View>
        );
      })}
    </View>
  );
}
