import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { WaitSettings } from '@/components/memory/WaitSettings';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { ChevronDown, SlidersHorizontal } from '@/components/ui/icons';
import { Text } from '@/components/ui/text';
import type { Save } from '@/services/Progress';

/** The wait settings behind a button, so they can be found without being in the way. */
export function StageSettings({ save }: { save: Save }) {
  const [open, setOpen] = useState(false);
  /** Stays true while folding up. Folded controls are gone, so the keyboard can't land on them. */
  const [shown, setShown] = useState(false);
  const unfolded = useSharedValue(0);
  const height = useSharedValue(0);

  useEffect(() => {
    unfolded.value = withTiming(open ? 1 : 0, { duration: 220 }, (finished) => {
      if (finished && !open) scheduleOnRN(setShown, false);
    });
  }, [open, unfolded]);

  const fold = useAnimatedStyle(() => ({ height: unfolded.value * height.value }));
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${unfolded.value * 180}deg` }] }));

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
        <Animated.View style={turn}>
          <Icon as={ChevronDown} size={22} strokeWidth={2.75} className="text-ink-faint" />
        </Animated.View>
      </Button>
      {/* A little wider than the controls, so their focus rings are not cut off. */}
      <Animated.View style={[{ marginHorizontal: -8, overflow: 'hidden' }, fold]}>
        {shown && (
          <View
            className="absolute inset-x-0 top-0 px-2 pb-2 pt-8"
            onLayout={(event) => {
              height.value = event.nativeEvent.layout.height;
            }}>
            <WaitSettings save={save} />
          </View>
        )}
      </Animated.View>
    </View>
  );
}
