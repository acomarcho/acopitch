import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import { ALL_NAMES, BLACK_KEYS, NOTE_NAMES, type NoteName, WHITE_KEYS } from '@/core/guess';
import { cn } from '@/lib/utils';

const WIDTH = 100 / WHITE_KEYS.length;
const BLACK_WIDTH = WIDTH * 0.62;

/** One octave of a piano that shows where notes are. Only a picture, the keys can't be pressed. */
export function Keyboard({
  notes,
  playing,
}: {
  /** The notes to light up. */
  notes: ReadonlyArray<NoteName>;
  playing: NoteName | undefined;
}) {
  const colour = (note: NoteName, idle: string) =>
    note === playing ? 'bg-butter' : notes.includes(note) ? 'bg-ocean' : idle;
  const label = `Piano: ${ALL_NAMES.filter((note) => notes.includes(note))
    .map((note) => NOTE_NAMES[note])
    .join(', ')}`;
  return (
    <View
      role="img"
      aria-label={label}
      className="h-[116px] w-full max-w-[308px] flex-row overflow-hidden rounded-[22px] border-2 border-line bg-line">
      {WHITE_KEYS.map((note) => (
        <View
          key={note}
          style={{ width: `${WIDTH}%` }}
          className={cn(
            'items-center justify-end border-line pb-2.5',
            note !== WHITE_KEYS.at(-1) && 'border-r-2',
            colour(note, 'bg-white')
          )}>
          <Text
            className={cn(
              'font-strong text-sm',
              note === playing ? 'text-ink' : notes.includes(note) ? 'text-white' : 'text-ink-faint'
            )}>
            {NOTE_NAMES[note]}
          </Text>
        </View>
      ))}
      {BLACK_KEYS.map((note) => {
        const before = WHITE_KEYS.filter((white) => white < note).length;
        return (
          <View
            key={note}
            style={{ width: `${BLACK_WIDTH}%`, left: `${before * WIDTH - BLACK_WIDTH / 2}%` }}
            className={cn(
              'absolute top-0 h-[62px] rounded-b-[10px] border-x-2 border-b-2 border-line',
              colour(note, 'bg-ink')
            )}
          />
        );
      })}
    </View>
  );
}
