import * as Option from 'effect/Option';
import { Hand, Mic, Volume2 } from '@/components/ui/icons';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { HoldRing } from '@/components/lesson/HoldRing';
import type { StepProps } from '@/components/lesson/types';
import { ScaleSteps } from '@/components/ScaleSteps';
import { Button, QuietButton } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Heading, StepHeading, Text } from '@/components/ui/text';
import { NOTES } from '@/core/music';
import { cn } from '@/lib/utils';
import { LessonEvent, type Phase } from '@/services/Lesson';

type AskingPhase = Extract<Phase, { _tag: 'MicOpening' | 'Cue' | 'Humming' | 'Picking' }>;

/** When nothing was heard for this long, the student gets a hint. */
const QUIET_MS = 6000;

/** The question itself: DO plays, then the student hums the note or picks a sound. */
export function Asking({ state, question, send, phase }: StepProps & { phase: AskingPhase }) {
  const picking = state.mode === 'pick';
  const playingDo = Option.contains(state.playing, question.key);

  return (
    <View className="grow gap-5">
      <View className="items-center gap-5 pt-2">
        <StepHeading className="text-center text-4xl leading-[44px]">
          Find the <Heading className="text-4xl text-coral">{NOTES[question.note].name}</Heading>
        </StepHeading>
        <ScaleSteps target={question.note} playing={playingDo ? 'DO' : undefined} />
      </View>

      <View className="grow items-center justify-center gap-4 py-2">
        {picking ? (
          <Options question={question} send={send} phase={phase} state={state} />
        ) : (
          <>
            <HoldRing
              progress={phase._tag === 'Humming' ? phase.progress : 0}
              mood={phase._tag === 'Cue' ? 'listen' : 'sing'}
            />
            <Status phase={phase} />
          </>
        )}
      </View>

      <View className="gap-2">
        {picking && (
          <Button
            disabled={phase._tag !== 'Picking' || Option.isNone(phase.picked)}
            onPress={() => send(LessonEvent.Submit())}>
            <Text>Check</Text>
          </Button>
        )}
        <Button
          variant="plain"
          disabled={phase._tag !== 'Humming' && phase._tag !== 'Picking'}
          onPress={() => send(LessonEvent.Listen({ pitches: [question.key] }))}>
          <Icon as={Volume2} className="text-ocean" />
          <Text>Hear DO again</Text>
        </Button>
        <QuietButton
          onPress={() => send(LessonEvent.ChangeMode({ mode: picking ? 'hum' : 'pick' }))}>
          <Icon as={picking ? Mic : Hand} size={18} strokeWidth={2.5} />
          <Text>{picking ? 'Hum instead' : "I can't talk now"}</Text>
        </QuietButton>
      </View>
    </View>
  );
}

function Status({ phase }: { phase: AskingPhase }) {
  const waiting = phase._tag === 'Humming' && !phase.heard;
  const [quiet, setQuiet] = useState(false);
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setQuiet(true), QUIET_MS);
    return () => {
      clearTimeout(timer);
      setQuiet(false);
    };
  }, [waiting]);

  const text =
    phase._tag === 'MicOpening'
      ? 'Allow the microphone to start'
      : phase._tag === 'Cue'
        ? 'This is DO'
        : waiting
          ? quiet
            ? "I can't hear you yet"
            : 'Now hum it'
          : 'Hold it steady';
  return (
    <Text aria-live="polite" className="font-strong text-lg text-ink-soft">
      {text}
    </Text>
  );
}

function Options({ question, phase, state, send }: StepProps & { phase: AskingPhase }) {
  const picked = phase._tag === 'Picking' ? Option.getOrUndefined(phase.picked) : undefined;
  return (
    <View role="group" aria-label="Sounds" className="w-full flex-row flex-wrap gap-3">
      {question.options.map((pitch, i) => {
        const selected = pitch === picked;
        return (
          <Button
            key={pitch}
            aria-pressed={selected}
            aria-label={`Sound ${i + 1}`}
            variant={selected ? 'selected' : 'plain'}
            disabled={phase._tag !== 'Picking'}
            className={cn('flex-1', question.options.length === 3 ? 'min-w-[30%]' : 'min-w-[46%]')}
            faceClassName="min-h-[84px]"
            onPress={() => send(LessonEvent.Pick({ pitch }))}>
            <Icon
              as={Volume2}
              size={26}
              strokeWidth={2.5}
              className={
                selected
                  ? Option.contains(state.playing, pitch)
                    ? 'text-butter'
                    : 'text-white'
                  : 'text-ocean'
              }
            />
            <Text className="text-2xl">{i + 1}</Text>
          </Button>
        );
      })}
    </View>
  );
}
