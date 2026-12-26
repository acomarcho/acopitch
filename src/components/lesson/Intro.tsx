import * as Option from 'effect/Option';
import { Mic, Volume2 } from '@/components/ui/icons';
import { Pressable, View } from 'react-native';

import { ScaleSteps } from '@/components/ScaleSteps';
import { SealBubble } from '@/components/Seal';
import { Button, QuietButton } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Heading, Text } from '@/components/ui/text';
import type { Level } from '@/core/levels';
import { keysFor, NOTES, pitchOf, SCALE, type Voice } from '@/core/music';
import { setVoice, useProgress } from '@/hooks/useProgress';
import type { Send } from '@/hooks/useLesson';
import { cn } from '@/lib/utils';
import { LessonEvent, type LessonState } from '@/services/Lesson';

const VOICES: ReadonlyArray<{ voice: Voice; label: string }> = [
  { voice: 'low', label: 'Low voice' },
  { voice: 'high', label: 'High voice' },
];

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
              Meet <Heading className="text-4xl text-coral">{NOTES[note].name}</Heading>
            </>
          ) : (
            'Checkpoint'
          )}
        </Heading>
        <ScaleSteps target={note} playing={SCALE.find((n) => pitchOf(n, key) === playing)} />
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
        <View
          role="radiogroup"
          aria-label="Your voice"
          className="flex-row rounded-[18px] bg-ink/5 p-1">
          {VOICES.map(({ voice: option, label }) => (
            <Pressable
              key={option}
              role="radio"
              aria-checked={voice === option}
              onPress={() => setVoice(option)}
              className={cn(
                'h-11 flex-1 items-center justify-center rounded-[14px] outline-none web:focus-visible:ring-4 web:focus-visible:ring-sky-deep',
                voice === option && 'bg-white'
              )}>
              <Text className={cn('font-strong', voice === option ? 'text-ink' : 'text-ink-faint')}>
                {label}
              </Text>
            </Pressable>
          ))}
        </View>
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
