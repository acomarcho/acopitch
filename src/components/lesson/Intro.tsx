import * as Option from 'effect/Option';
import { Mic, Volume2 } from '@/components/ui/icons';
import { View } from 'react-native';

import { ScaleSteps } from '@/components/ScaleSteps';
import { SealBubble } from '@/components/Seal';
import { Button, QuietButton } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Heading, Text } from '@/components/ui/text';
import type { Level } from '@/core/levels';
import { keysFor, NOTES, pitchOf, SCALE } from '@/core/music';
import { useProgress } from '@/hooks/useProgress';
import type { Send } from '@/hooks/useLesson';
import { LessonEvent, type LessonState } from '@/services/Lesson';

export function Intro({ level, state, send }: { level: Level; state: LessonState; send: Send }) {
  const save = useProgress();
  const voice = save?.voice ?? 'low';
  const note = level.introduces;
  const key = keysFor(voice, note ?? 'DO')[5]!;
  const playing = Option.getOrUndefined(state.playing);
  const start = (mode: LessonState['mode']) => send(LessonEvent.Start({ mode }));

  return (
    <View className="grow gap-6">
      <View className="grow items-center justify-center gap-6">
        <SealBubble mood={playing === undefined ? 'smile' : 'listen'} />
        <Heading className="text-center text-4xl leading-[44px]">
          {note ? (
            <>
              Meet <Text className="font-display text-4xl text-coral">{NOTES[note].name}</Text>
            </>
          ) : (
            'Checkpoint'
          )}
        </Heading>
        <ScaleSteps
          target={note}
          learned={note ? [] : level.notes}
          playing={SCALE.find((n) => pitchOf(n, key) === playing)}
        />
        {note ? (
          <Button
            variant="plain"
            onPress={() => send(LessonEvent.Listen({ pitches: [key, pitchOf(note, key)] }))}>
            <Icon as={Volume2} className="text-coral" />
            <Text>DO, then {NOTES[note].name}</Text>
          </Button>
        ) : (
          <Text className="text-center text-ink-soft">All the notes so far, mixed up</Text>
        )}
      </View>

      <View className="gap-3">
        <Button onPress={() => start('hum')}>
          <Icon as={Mic} strokeWidth={2.5} />
          <Text>Start humming</Text>
        </Button>
        <QuietButton onPress={() => start('pick')}>
          <Text>I can't talk now</Text>
        </QuietButton>
      </View>
    </View>
  );
}
