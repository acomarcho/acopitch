import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { WaitSettings } from '@/components/memory/WaitSettings';
import { type Motion, Moving, useReducedMotion } from '@/components/Moving';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { ChevronDown, SlidersHorizontal } from '@/components/ui/icons';
import { Text } from '@/components/ui/text';
import type { Save } from '@/services/Progress';

const FOLD_MS = 220;
const FOLDING: Motion = {
  transitionProperty: ['height', 'transform'],
  transitionDuration: `${FOLD_MS}ms`,
  transitionTimingFunction: 'ease-in-out',
};

/** The wait settings behind a button, so they can be found without being in the way. */
export function StageSettings({ save }: { save: Save }) {
  const [open, setOpen] = useState(false);
  /** Stays true while folding up. Folded controls are gone, so the keyboard can't land on them. */
  const [shown, setShown] = useState(false);
  const [height, setHeight] = useState(0);
  const still = useReducedMotion();

  useEffect(() => {
    if (open) return;
    const folded = setTimeout(() => setShown(false), still ? 0 : FOLD_MS);
    return () => clearTimeout(folded);
  }, [open, still]);

  return (
    <View>
      <Button
        variant="plain"
        className="self-center"
        aria-expanded={open}
        onPress={() => {
          setShown(true);
          setOpen(!open);
        }}>
        <Icon as={SlidersHorizontal} size={22} strokeWidth={2.5} className="text-ink-soft" />
        <Text>Settings</Text>
        <Moving motion={FOLDING} style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
          <Icon as={ChevronDown} size={22} strokeWidth={2.75} className="text-ink-faint" />
        </Moving>
      </Button>
      {/* A little wider than the controls, so their focus rings are not cut off. */}
      <Moving
        motion={FOLDING}
        style={{ marginHorizontal: -8, overflow: 'hidden', height: open ? height : 0 }}>
        {shown && (
          <View
            className="absolute inset-x-0 top-0 px-2 pb-2 pt-8"
            onLayout={({ nativeEvent: { layout } }) => {
              // Behind another screen it measures 0, and would unfold again on the way back.
              if (layout.height > 0) setHeight(layout.height);
            }}>
            <WaitSettings save={save} />
          </View>
        )}
      </Moving>
    </View>
  );
}
