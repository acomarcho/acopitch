import { LevelPath } from '@/components/LevelPath';
import { Icon } from '@/components/ui/icon';
import { Flag } from '@/components/ui/icons';
import { Text } from '@/components/ui/text';
import { UNITS } from '@/core/levels';

export default function RelativePitch() {
  return (
    <LevelPath
      title="Relative pitch"
      units={UNITS}
      looks={['coral', 'ocean', 'grape']}
      hrefOf={({ id }) => ({ pathname: '/lesson/[id]', params: { id } })}>
      {({ introduces: note }) =>
        note ? (
          <Text className="font-display text-2xl text-white">
            {note === 'HIGH_DO' ? 'DO' : note}
          </Text>
        ) : (
          <Icon as={Flag} size={30} strokeWidth={2.75} className="text-white" />
        )
      }
    </LevelPath>
  );
}
