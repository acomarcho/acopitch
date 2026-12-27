import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { SealBubble, type SealMood } from '@/components/Seal';

const SIZE = 216;
const THICKNESS = 14;
const RADIUS = (SIZE - THICKNESS) / 2;
const LENGTH = 2 * Math.PI * RADIUS;

/** Fills up while the student holds a steady note. */
export function HoldRing({
  progress,
  mood,
  label = 'How long you held the note',
}: {
  progress: number;
  mood: SealMood;
  label?: string;
}) {
  return (
    <View
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress * 100)}>
      <SealBubble mood={mood} size={SIZE}>
        <Svg width={SIZE} height={SIZE} style={{ position: 'absolute' }}>
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            stroke="#A5D6EC"
            strokeWidth={THICKNESS}
            fill="none"
          />
          {progress > 0 && (
            <Circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              stroke="#D93D62"
              strokeWidth={THICKNESS}
              strokeLinecap="round"
              strokeDasharray={[LENGTH, LENGTH]}
              strokeDashoffset={LENGTH * (1 - progress)}
              transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
              fill="none"
            />
          )}
        </Svg>
      </SealBubble>
    </View>
  );
}
