import { View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Star } from '@/components/ui/icons';
import type { Stars } from '@/core/levels';

export function StarRow({ stars }: { stars: Stars }) {
  return (
    <View className="h-6 flex-row items-center gap-0.5" aria-hidden>
      {[1, 2, 3].map((n) => (
        <Icon
          key={n}
          as={Star}
          size={18}
          strokeWidth={2.5}
          className={n <= stars ? 'text-butter' : 'text-line-edge'}
          fill={n <= stars ? '#FFC94D' : 'none'}
        />
      ))}
    </View>
  );
}
