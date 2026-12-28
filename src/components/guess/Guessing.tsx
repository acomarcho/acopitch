import * as Option from 'effect/Option';
import { Pressable, View } from 'react-native';

import { NoteGrid } from '@/components/guess/NoteGrid';
import { SoundOptions } from '@/components/SoundOptions';
import { Button, QuietButton } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Volume2 } from '@/components/ui/icons';
import { StepHeading, Text } from '@/components/ui/text';
import {
  type GuessLevel,
  type GuessQuestion,
  homeOf,
  inOctaveOf,
  nameOf,
  NOTE_NAMES,
} from '@/core/guess';
import { isCorrect } from '@/core/music';
import type { SendGuess } from '@/hooks/useLesson';
import { cn } from '@/lib/utils';
import { GuessEvent, type GuessPhase, type GuessState } from '@/services/GuessLesson';

/**
 * A question and its answer. Both are the same screen: the answer only colours the buttons, so
 * nothing moves. From then on every button plays its sound, to compare them.
 */
export function Guessing({
  level,
  state,
  question,
  phase,
  send,
}: {
  level: GuessLevel;
  state: GuessState;
  question: GuessQuestion;
  phase: Extract<GuessPhase, { _tag: 'Guessing' | 'Result' }>;
  send: SendGuess;
}) {
  const { pitch, kind, options } = question;
  const name = NOTE_NAMES[nameOf(pitch)];
  const take = phase._tag === 'Result' ? phase.take : undefined;
  const correct = take !== undefined && isCorrect(take);
  const picked = phase._tag === 'Guessing' ? Option.getOrUndefined(phase.picked) : undefined;
  const listen = (sound: number) => send(GuessEvent.Listen({ pitches: [sound] }));

  return (
    <View className="grow gap-5">
      <View className="items-center pt-2">
        <StepHeading
          // A new heading for the answer, so screen readers read it out.
          key={phase._tag}
          className={cn('text-center text-4xl leading-[44px]', correct && 'text-mint')}>
          {take ? (
            correct ? (
              `Yes, ${name}!`
            ) : (
              <>
                It was{' '}
                <Text className="font-display text-4xl text-mint">
                  {kind === 'name' ? name : `number ${options.indexOf(pitch) + 1}`}
                </Text>
              </>
            )
          ) : kind === 'name' ? (
            'Which note is this?'
          ) : (
            <>
              Find the <Text className="font-display text-4xl text-ocean">{name}</Text>
            </>
          )}
        </StepHeading>
      </View>

      <View className="grow items-center justify-center py-2">
        {kind === 'name' ? (
          <PlayButton
            playing={Option.contains(state.playing, pitch)}
            onPress={() => listen(pitch)}
          />
        ) : (
          <SoundOptions
            options={options}
            picked={picked === undefined ? [] : [picked]}
            playing={state.playing}
            disabled={false}
            answer={take && { picked: take.pitch, right: take.target }}
            onPick={(sound) => (take ? listen(sound) : send(GuessEvent.Pick({ pitch: sound })))}
          />
        )}
      </View>

      {kind === 'name' && (
        <NoteGrid
          notes={level.notes}
          playing={Option.getOrUndefined(Option.map(state.playing, nameOf))}
          answer={take && { picked: nameOf(take.pitch), right: nameOf(take.target) }}
          onPick={(note) => {
            const sound = inOctaveOf(pitch, note);
            if (take) listen(sound);
            else send(GuessEvent.Answer({ pitch: sound }));
          }}
        />
      )}

      {/* As high in every state, so the notes stay where they are. */}
      <View className={cn('justify-end gap-2', kind === 'name' ? 'min-h-[59px]' : 'min-h-[115px]')}>
        {take ? (
          <Button variant={correct ? 'good' : 'primary'} onPress={() => send(GuessEvent.Next())}>
            <Text>Next</Text>
          </Button>
        ) : (
          <>
            {kind === 'find' && (
              <Button
                disabled={picked === undefined}
                onPress={() => picked !== undefined && send(GuessEvent.Answer({ pitch: picked }))}>
                <Text>Check</Text>
              </Button>
            )}
            <QuietButton onPress={() => listen(homeOf(level))}>
              <Icon as={Volume2} size={18} strokeWidth={2.5} />
              <Text>Hear C</Text>
            </QuietButton>
          </>
        )}
      </View>
    </View>
  );
}

/** The note of the question. It glows while it sounds. */
function PlayButton({ playing, onPress }: { playing: boolean; onPress: () => void }) {
  return (
    <View
      className={cn(
        'h-[148px] w-[148px] items-center justify-center rounded-full',
        playing ? 'bg-butter-soft' : 'bg-ocean-soft'
      )}>
      <Pressable
        role="button"
        aria-label="Hear it again"
        onPress={onPress}
        className="group h-[119px] w-[112px] rounded-full bg-ocean-edge outline-none web:focus-visible:ring-4 web:focus-visible:ring-sky-deep">
        <View className="h-28 w-28 items-center justify-center rounded-full bg-ocean group-active:mt-[7px]">
          <Icon
            as={Volume2}
            size={48}
            strokeWidth={2.5}
            className={playing ? 'text-butter' : 'text-white'}
          />
        </View>
      </Pressable>
    </View>
  );
}
