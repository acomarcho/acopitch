import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Music } from '@/components/ui/icons';
import { Switch } from '@/components/ui/switch';
import { Text } from '@/components/ui/text';
import { MELODY_SECONDS } from '@/core/memory';
import { setMelody, setMelodySeconds } from '@/hooks/useProgress';
import type { Save } from '@/services/Progress';

/** How long the wait between the notes and the answer is, and whether a melody plays in it. */
export function WaitSettings({ save }: { save: Save }) {
  const { melodySeconds = MELODY_SECONDS[0], melody = false } = save;
  return (
    <View className="gap-6">
      <View className="gap-3">
        <Text className="font-strong text-ink-soft">Note waiting time</Text>
        <View role="group" aria-label="Note waiting time" className="flex-row gap-3">
          {MELODY_SECONDS.map((seconds) => (
            <Button
              key={seconds}
              className="flex-1"
              variant={seconds === melodySeconds ? 'selected' : 'plain'}
              aria-pressed={seconds === melodySeconds}
              onPress={() => setMelodySeconds(seconds)}>
              <Text>{seconds} seconds</Text>
            </Button>
          ))}
        </View>
      </View>
      <Switch
        icon={Music}
        label="Waiting melody"
        hint="Plays a tune while you wait, to make it harder"
        on={melody}
        onChange={() => setMelody(!melody)}
      />
    </View>
  );
}
