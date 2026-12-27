import { View } from 'react-native';

import { HoldRing } from '@/components/lesson/HoldRing';
import { NoteSlots, type Slot } from '@/components/memory/NoteSlots';
import { SoundOptions } from '@/components/SoundOptions';
import { Button, QuietButton } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Hand, Mic, Undo } from '@/components/ui/icons';
import { StepHeading, Text } from '@/components/ui/text';
import type { Round } from '@/core/memory';
import type { SendMemory } from '@/hooks/useLesson';
import { useTooQuiet } from '@/hooks/useTooQuiet';
import { MemoryEvent, type MemoryPhase, type MemoryState } from '@/services/MemoryLesson';

type RecallPhase = Extract<
  MemoryPhase,
  { _tag: 'MicOpening' | 'Remember' | 'Distract' | 'Humming' | 'Picking' }
>;

/** A round: the notes play, a wait with a melody or in silence, then the student gives the notes back. */
export function Recall({
  state,
  round,
  phase,
  send,
}: {
  state: MemoryState;
  round: Round;
  phase: RecallPhase;
  send: SendMemory;
}) {
  const count = round.notes.length;
  const picking = phase._tag === 'Picking';
  const humming = phase._tag === 'Humming';
  const answering = picking || humming;
  const tooQuiet = useTooQuiet(humming && phase.progress === 0 && !phase.ending);
  const progress = humming || phase._tag === 'Distract' ? phase.progress : 0;

  return (
    <View className="grow gap-5">
      <View className="items-center gap-6 pt-2">
        <StepHeading key={titleOf(phase, count)} className="text-center text-4xl leading-[44px]">
          {titleOf(phase, count)}
        </StepHeading>
        <NoteSlots slots={slotsOf(round, phase)} />
      </View>

      <View className="grow items-center justify-center gap-4 py-2">
        {picking ? (
          <SoundOptions
            options={round.options}
            picked={phase.picked}
            playing={state.playing}
            disabled={false}
            onPick={(pitch) => send(MemoryEvent.Pick({ pitch }))}
          />
        ) : (
          <>
            <HoldRing
              progress={progress}
              label={humming ? 'How long you held the note' : 'How much of the wait is over'}
              mood={humming ? 'sing' : 'listen'}
            />
            <Text aria-live="polite" className="font-strong text-lg text-ink-soft">
              {tooQuiet ? "I can't hear you yet" : statusOf(phase, count)}
            </Text>
          </>
        )}
      </View>

      {/* Keeps its height while the notes play, so the seal stays where it is. */}
      <View className="min-h-12 gap-2">
        {picking && (
          <Button disabled={phase.picked.length < count} onPress={() => send(MemoryEvent.Submit())}>
            <Text>Check</Text>
          </Button>
        )}
        {(answering || phase._tag === 'MicOpening') && (
          <View className="flex-row justify-center gap-2">
            {humming && phase.saved.length > 0 && (
              <QuietButton onPress={() => send(MemoryEvent.Undo())}>
                <Icon as={Undo} size={18} strokeWidth={2.5} />
                <Text>Undo</Text>
              </QuietButton>
            )}
            <QuietButton
              onPress={() => send(MemoryEvent.ChangeMode({ mode: picking ? 'hum' : 'pick' }))}>
              <Icon as={picking ? Mic : Hand} size={18} strokeWidth={2.5} />
              <Text>{picking ? 'Hum instead' : "I can't talk now"}</Text>
            </QuietButton>
          </View>
        )}
      </View>
    </View>
  );
}

const titleOf = (phase: RecallPhase, count: number): string => {
  switch (phase._tag) {
    case 'MicOpening':
      return 'Let me listen';
    case 'Remember':
      return count === 1 ? 'Remember this' : 'Remember these';
    case 'Distract':
      return count === 1 ? 'Hold on to it' : 'Hold on to them';
    case 'Humming':
      return count === 1 ? 'Hum it back' : 'Hum them back';
    case 'Picking':
      return count === 1 ? 'Which one was it?' : `Which ${count} were they?`;
  }
};

const statusOf = (phase: Exclude<RecallPhase, { _tag: 'Picking' }>, count: number): string => {
  switch (phase._tag) {
    case 'MicOpening':
      return 'Allow the microphone to start';
    case 'Remember':
      return phase.at < count ? 'Listen' : 'Keep it in your head';
    case 'Distract':
      return `${phase.secondsLeft}`;
    case 'Humming':
      if (phase.ending) return 'Got it, take a breath';
      if (phase.progress > 0) return 'Hold it steady';
      return count === 1
        ? 'Now hum it'
        : phase.saved.length === 0
          ? 'Any order is fine'
          : 'Now another one';
  }
};

const slotsOf = (round: Round, phase: RecallPhase): ReadonlyArray<Slot> =>
  round.notes.map((_, i) => {
    switch (phase._tag) {
      case 'MicOpening':
        return 'empty';
      case 'Remember':
        return i < phase.at ? 'kept' : i === phase.at ? 'playing' : 'empty';
      case 'Distract':
        return 'kept';
      case 'Humming':
        return i < phase.saved.length ? 'kept' : 'empty';
      case 'Picking':
        return i < phase.picked.length ? 'kept' : 'empty';
    }
  });
