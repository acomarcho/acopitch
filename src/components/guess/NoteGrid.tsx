import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { ALL_NAMES, NOTE_NAMES, type NoteName } from '@/core/guess';
import { cn } from '@/lib/utils';

/** All 12 note names, always in the same place. The ones outside this level lie flat. */
export function NoteGrid({
  notes,
  playing,
  answer,
  onPick,
}: {
  notes: ReadonlyArray<NoteName>;
  playing: NoteName | undefined;
  /** Set once the student answered: colours their note and the right one. */
  answer: { readonly picked: NoteName; readonly right: NoteName } | undefined;
  onPick: (note: NoteName) => void;
}) {
  return (
    <View role="group" aria-label="Notes" className="w-full gap-3">
      {[0, 4, 8].map((start) => (
        <View key={start} className="flex-row gap-3">
          {ALL_NAMES.slice(start, start + 4).map((note) => {
            const name = NOTE_NAMES[note];
            if (!notes.includes(note)) {
              return (
                <View
                  key={note}
                  aria-hidden
                  className="mb-[5px] h-[54px] flex-1 items-center justify-center rounded-[22px] bg-line/60">
                  <Text className="font-display text-xl text-ink-faint opacity-50">{name}</Text>
                </View>
              );
            }
            const right = note === answer?.right;
            const wrong = note === answer?.picked && !right;
            return (
              <Button
                key={note}
                variant={right ? 'good' : wrong ? 'primary' : 'plain'}
                aria-label={`${name.replace('♭', ' flat')}${right ? ', the right note' : wrong ? ', your answer' : ''}`}
                className="flex-1"
                faceClassName="px-0"
                onPress={() => onPick(note)}>
                <Text className={cn((right || wrong) && note === playing && 'text-butter')}>
                  {name}
                </Text>
              </Button>
            );
          })}
        </View>
      ))}
    </View>
  );
}
