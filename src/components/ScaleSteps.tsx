import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import { NOTES, type Note, SCALE } from '@/core/music';
import { cn } from '@/lib/utils';

/** The scale as a staircase, so the student sees how far the asked note is above DO. */
export function ScaleSteps({
  target,
  learned = [],
  playing,
  right = false,
  children,
}: {
  target?: Note | undefined;
  /** Notes the student already knows. They light up like DO. */
  learned?: ReadonlyArray<Note>;
  /** The step that is sounding right now. */
  playing?: Note | undefined;
  /** The student is on the asked note right now. */
  right?: boolean;
  /** Drawn on top, such as the arrow of the helper. */
  children?: ReactNode;
}) {
  return (
    <View
      role="img"
      aria-label={
        target
          ? `The scale. ${NOTES[target].name} is step ${SCALE.indexOf(target) + 1} of 8.`
          : [
              'The scale',
              ...SCALE.filter((n) => learned.includes(n)).map((n) => NOTES[n].name),
            ].join(', ')
      }
      className="h-28 w-full max-w-sm flex-row items-end gap-1.5">
      {SCALE.map((note, i) => {
        const isDo = note === 'DO';
        const isTarget = note === target;
        const known = isDo || learned.includes(note);
        const named = known || isTarget || note === playing;
        return (
          <View key={note} className="flex-1 items-center gap-1">
            {named && (
              <Text className={cn('font-display text-sm', isTarget ? 'text-coral' : 'text-ocean')}>
                {isDo || note === 'HIGH_DO' ? 'DO' : note}
              </Text>
            )}
            <View
              className={cn(
                'w-full rounded-xl web:transition-colors',
                known
                  ? 'bg-sky-deep'
                  : isTarget
                    ? cn(
                        'border-2 border-dashed border-coral bg-coral-soft',
                        right && 'border-mint bg-mint-soft'
                      )
                    : 'bg-ink/[0.07]',
                playing === note &&
                  (known ? 'bg-ocean' : isTarget ? 'border-solid bg-coral' : 'bg-sky-deep')
              )}
              style={{ height: 22 + i * 8 }}
            />
          </View>
        );
      })}
      {children}
    </View>
  );
}
