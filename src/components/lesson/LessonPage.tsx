import type { Href } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TopBar } from '@/components/TopBar';

/** What every lesson sits in: the bar with the progress on top, and one column below it. */
export function LessonPage({
  back,
  progress,
  label,
  action,
  children,
}: {
  back: Href;
  progress: number;
  label: string;
  /** A button to the right of the progress bar. */
  action?: ReactNode;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1 bg-cream" style={{ paddingTop: insets.top }}>
      <View className="mx-auto w-full max-w-xl px-5">
        <TopBar back={back} leave progress={progress} label={label}>
          {action}
        </TopBar>
      </View>
      <ScrollView className="flex-1" contentContainerClassName="grow">
        <View
          className="mx-auto w-full max-w-xl grow px-5 pt-2 web:max-h-[860px]"
          style={{ paddingBottom: insets.bottom + 20 }}>
          {children}
        </View>
      </ScrollView>
    </View>
  );
}
