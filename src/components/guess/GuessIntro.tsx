import * as Option from 'effect/Option';
import { useWindowDimensions, View } from 'react-native';

import { Keyboard } from '@/components/guess/Keyboard';
import { SealBubble } from '@/components/Seal';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Volume2 } from '@/components/ui/icons';
import { Heading, Text } from '@/components/ui/text';
import { Tooltip } from '@/components/ui/tooltip';
import { type GuessLevel, homeOf, nameOf, NOTE_NAMES } from '@/core/guess';
import type { SendGuess } from '@/hooks/useLesson';
import { GuessEvent, type GuessState } from '@/services/GuessLesson';

const whereOf = ({ octaves }: GuessLevel): string =>
  octaves.length === 3 ? 'any octave' : `${octaves.join(' and ')} octave`;

export function GuessIntro({
  level,
  state,
  send,
}: {
  level: GuessLevel;
  state: GuessState;
  send: SendGuess;
}) {
  const { introduces: note, notes } = level;
  const { height } = useWindowDimensions();
  const playing = Option.getOrUndefined(state.playing);
  const examples = (note === undefined ? notes : [0, note]).map((name) => homeOf(level) + name);

  return (
    <View className="grow gap-6">
      <View className="grow items-center justify-center gap-6">
        <SealBubble
          // Small phones need the room for the keyboard.
          size={height < 720 ? 116 : undefined}
          mood={playing === undefined ? 'smile' : 'listen'}
        />
        <Heading className="text-center text-4xl leading-[44px]">
          {note === undefined ? (
            level.title
          ) : (
            <>
              Meet <Text className="font-display text-4xl text-ocean">{NOTE_NAMES[note]}</Text>
            </>
          )}
        </Heading>
        <Keyboard
          notes={note === undefined ? notes : [note]}
          playing={playing === undefined ? undefined : nameOf(playing)}
        />
        {!level.checkpoint && (
          <Button variant="plain" onPress={() => send(GuessEvent.Listen({ pitches: examples }))}>
            <Icon as={Volume2} className="text-ocean" />
            <Text>{note === undefined ? 'Hear them' : `C, then ${NOTE_NAMES[note]}`}</Text>
          </Button>
        )}
        {note === undefined ? (
          <Text className="text-center text-ink-soft">
            {notes.length} notes, {whereOf(level)}
          </Text>
        ) : (
          <View className="flex-row items-center gap-3">
            <Text className="text-ink-soft">C is your home note</Text>
            <Tooltip about="the home note">
              Remember how C sounds. Then feel how far every other note is from it.
            </Tooltip>
          </View>
        )}
      </View>
      <Button onPress={() => send(GuessEvent.Start({ mode: 'pick' }))}>
        <Text>Start</Text>
      </Button>
    </View>
  );
}
