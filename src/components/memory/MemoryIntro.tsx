import { View } from 'react-native';

import { NoteSlots } from '@/components/memory/NoteSlots';
import { SealBubble } from '@/components/Seal';
import { Button, QuietButton } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Mic } from '@/components/ui/icons';
import { Heading, Text } from '@/components/ui/text';
import type { Stage } from '@/core/memory';
import type { SendMemory } from '@/hooks/useLesson';
import { useProgress } from '@/hooks/useProgress';
import { MemoryEvent } from '@/services/MemoryLesson';

export function MemoryIntro({ stage, send }: { stage: Stage; send: SendMemory }) {
  const save = useProgress();
  return (
    <View className="grow gap-6">
      <View className="grow items-center justify-center gap-6">
        <SealBubble mood="smile" />
        <Heading className="text-center text-4xl leading-[44px]">
          Remember <Text className="font-display text-4xl text-grape">{stage.title}</Text>
        </Heading>
        <NoteSlots slots={Array.from({ length: stage.count }, () => 'kept')} />
        <Text className="max-w-xs text-center text-ink-soft">
          {save && (save.melody ?? true)
            ? 'A melody will try to make you forget'
            : 'Then keep it in your head for a bit'}
        </Text>
      </View>

      <View className="gap-3">
        <Button onPress={() => send(MemoryEvent.Start({ mode: 'hum' }))}>
          <Icon as={Mic} strokeWidth={2.5} />
          <Text>Start humming</Text>
        </Button>
        <QuietButton onPress={() => send(MemoryEvent.Start({ mode: 'pick' }))}>
          <Text>I can't talk now</Text>
        </QuietButton>
      </View>
    </View>
  );
}
