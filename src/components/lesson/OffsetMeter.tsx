import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import { TOLERANCE } from '@/core/music';

/** The meter ends here, in semitones. Bigger misses sit at the edge. */
const EDGE = 4;
const toPercent = (offset: number) => 50 + (Math.max(-EDGE, Math.min(EDGE, offset)) / EDGE) * 46;

/** Shows where the answer landed. The green part counts as right. */
export function OffsetMeter({ offset }: { offset: number }) {
  const left = toPercent(-TOLERANCE);
  const correct = Math.abs(offset) <= TOLERANCE;
  return (
    <View className="w-full max-w-sm gap-2" aria-hidden>
      <View className="h-8 justify-center">
        <View className="h-4 overflow-hidden rounded-full bg-ink/10">
          <View
            className="absolute h-full rounded-full bg-mint opacity-60"
            style={{ left: `${left}%`, width: `${toPercent(TOLERANCE) - left}%` }}
          />
        </View>
        <View
          className={`absolute h-8 w-8 rounded-full border-4 border-white ${correct ? 'bg-mint' : 'bg-coral'}`}
          style={{ left: `${toPercent(offset)}%`, marginLeft: -16 }}
        />
      </View>
      <View className="flex-row justify-between">
        <Text className="text-sm text-ink-soft">Lower</Text>
        <Text className="text-sm text-ink-soft">Higher</Text>
      </View>
    </View>
  );
}
