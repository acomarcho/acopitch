import { useEffect, useRef } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { SCALE } from '@/core/music';

const WIDTH = 28;
const HEIGHT = 22;

/** Points at where the hum is on the scale right now. Hidden while nothing is heard. */
export function HumArrow({ place }: { place: { step: number; right: boolean } | undefined }) {
  const left = useSharedValue(0);
  const opacity = useSharedValue(0);
  const wasVisible = useRef(false);
  const step = place?.step;

  useEffect(() => {
    const visible = step !== undefined;
    if (visible) {
      const percent = ((step + 0.5) / SCALE.length) * 100;
      // It appears in the right place instead of sliding in from the last one.
      left.value = wasVisible.current ? withTiming(percent, { duration: 120 }) : percent;
    }
    if (visible !== wasVisible.current) opacity.value = withTiming(visible ? 1 : 0, { duration: 150 });
    wasVisible.current = visible;
  }, [step, left, opacity]);

  const style = useAnimatedStyle(() => ({ left: `${left.value}%`, opacity: opacity.value }));
  const color = place?.right ? '#1F8059' : '#7A63C9';

  return (
    <Animated.View
      aria-hidden
      pointerEvents="none"
      style={[
        { position: 'absolute', top: '100%', marginTop: 8, marginLeft: -WIDTH / 2 },
        { width: WIDTH, height: HEIGHT },
        style,
      ]}>
      <Svg width={WIDTH} height={HEIGHT} viewBox="0 0 28 22">
        <Path
          d="M14 4 24 18H4Z"
          fill={color}
          stroke={color}
          strokeWidth={6}
          strokeLinejoin="round"
        />
      </Svg>
    </Animated.View>
  );
}
