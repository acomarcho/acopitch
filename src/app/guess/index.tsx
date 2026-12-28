import { LevelPath } from '@/components/LevelPath';
import { Icon } from '@/components/ui/icon';
import { Flag, Piano } from '@/components/ui/icons';
import { Text } from '@/components/ui/text';
import { GUESS_UNITS, type GuessLevel, NOTE_NAMES } from '@/core/guess';

export default function PerfectPitch() {
  return (
    <LevelPath
      title="Perfect pitch"
      units={GUESS_UNITS}
      looks={['ocean', 'grape', 'mint', 'coral']}
      hrefOf={({ id }) => ({ pathname: '/guess/[id]', params: { id } })}>
      {(level) => <Face level={level} />}
    </LevelPath>
  );
}

function Face({ level }: { level: GuessLevel }) {
  const { introduces, checkpoint, notes } = level;
  if (introduces !== undefined) {
    return <Text className="font-display text-2xl text-white">{NOTE_NAMES[introduces]}</Text>;
  }
  if (checkpoint || notes.length === NOTE_NAMES.length) {
    return (
      <Icon as={checkpoint ? Flag : Piano} size={30} strokeWidth={2.75} className="text-white" />
    );
  }
  return (
    <Text className="font-display text-xl text-white">
      {NOTE_NAMES[notes[0]!]}–{NOTE_NAMES[notes.at(-1)!]}
    </Text>
  );
}
