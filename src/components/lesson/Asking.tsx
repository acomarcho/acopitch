import * as Option from 'effect/Option';
import { ChartNoAxesColumnIncreasing, Hand, Mic, Volume2 } from '@/components/ui/icons';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { HumArrow } from '@/components/lesson/HumArrow';
import { HoldRing } from '@/components/lesson/HoldRing';
import type { StepProps } from '@/components/lesson/types';
import { ScaleSteps } from '@/components/ScaleSteps';
import { Button, QuietButton } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { StepHeading, Text } from '@/components/ui/text';
import { NOTES, placeHum } from '@/core/music';
import { useProgress } from '@/hooks/useProgress';
import { cn } from '@/lib/utils';
import { LessonEvent, type Phase } from '@/services/Lesson';

type AskingPhase = Extract<Phase, { _tag: 'MicOpening' | 'Cue' | 'Humming' | 'Picking' }>;

/** When nothing was heard for this long, the student gets a hint. */
const QUIET_MS = 6000;

/** The question itself: DO plays, then the student hums the note or picks a sound. */
export function Asking({ state, question, send, phase }: StepProps & { phase: AskingPhase }) {
  const picking = state.mode === 'pick';
  const playingDo = Option.contains(state.playing, question.key);
  const scaleNote = Option.getOrUndefined(state.scaleNote);
  const canListen = phase._tag === 'Humming' || phase._tag === 'Picking' || scaleNote !== undefined;

  const helper = useProgress()?.helper ?? false;
  const pitch = phase._tag === 'Humming' ? Option.getOrUndefined(phase.pitch) : undefined;
  const place =
    helper && pitch !== undefined ? placeHum(question.note, question.key, pitch) : undefined;

  return (
    <View className="grow gap-5">
      <View className="items-center gap-5 pt-2">
        <StepHeading className="text-center text-4xl leading-[44px]">
          Find the <Text className="font-display text-4xl text-coral">{NOTES[question.note].name}</Text>
        </StepHeading>
        <ScaleSteps
          target={question.note}
          playing={scaleNote ?? (playingDo ? 'DO' : undefined)}
          right={place?.right ?? false}>
          <HumArrow place={place} />
        </ScaleSteps>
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
            <Status phase={phase} scale={scaleNote !== undefined} />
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
        <View className="flex-row gap-3">
          <Button
            variant="plain"
            className="flex-1"
            aria-label="Hear DO again"
            disabled={!canListen}
            onPress={() => send(LessonEvent.Listen({ pitches: [question.key] }))}>
            <Icon as={Volume2} className="text-ocean" />
            <Text>{helper ? 'DO' : 'Hear DO again'}</Text>
          </Button>
          {helper && (
            <Button
              variant="plain"
              className="flex-1"
              aria-label="Hear the scale"
              disabled={!canListen}
              onPress={() => send(LessonEvent.PlayScale())}>
              <Icon as={ChartNoAxesColumnIncreasing} strokeWidth={3} className="text-ocean" />
              <Text>Scale</Text>
            </Button>
          )}
        </View>
        <QuietButton
          onPress={() => send(LessonEvent.ChangeMode({ mode: picking ? 'hum' : 'pick' }))}>
          <Icon as={picking ? Mic : Hand} size={18} strokeWidth={2.5} />
          <Text>{picking ? 'Hum instead' : "I can't talk now"}</Text>
        </QuietButton>
      </View>
    </View>
  );
}

function Status({ phase, scale }: { phase: AskingPhase; scale: boolean }) {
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
        ? scale
          ? 'This is the scale'
          : 'This is DO'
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
