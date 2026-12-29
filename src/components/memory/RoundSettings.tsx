import { useState } from 'react';
import { Dimensions, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { WaitSettings } from '@/components/memory/WaitSettings';
import { Moving } from '@/components/Moving';
import { IconButton } from '@/components/ui/icon-button';
import { SlidersHorizontal, X } from '@/components/ui/icons';
import { Heading, Text } from '@/components/ui/text';
import { useProgress } from '@/hooks/useProgress';

/** Opens the wait settings on top of a round, which keeps going behind them. */
export function RoundSettings({ playing }: { playing: boolean }) {
  const save = useProgress();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  /** Taken when it opens, so resizing the window doesn't slide the sheet in again. */
  const [height, setHeight] = useState(0);
  const close = () => setOpen(false);
  return (
    <>
      <IconButton
        icon={SlidersHorizontal}
        iconClassName="text-ink-soft"
        aria-label="Settings"
        onPress={() => {
          setHeight(Dimensions.get('window').height);
          setOpen(true);
        }}
      />
      <Modal
        visible={open}
        transparent
        animationType="fade"
        aria-label="Settings"
        onRequestClose={close}>
        <View className="flex-1 justify-end sm:justify-center">
          {/* Tapping next to the sheet closes it. Screen readers have the cross. */}
          <Pressable
            aria-hidden
            tabIndex={-1}
            onPress={close}
            className="absolute inset-0 bg-ink/40 web:cursor-default"
          />
          <Moving
            motion={{
              animationName: {
                from: { transform: `translateY(${height}px)` },
                to: { transform: 'translateY(0px)' },
              },
              animationDuration: '260ms',
              animationTimingFunction: 'ease-in-out',
            }}
            pointerEvents="box-none">
            <View
              className="mx-auto w-full max-w-xl gap-8 rounded-t-[32px] bg-cream px-5 pt-6 sm:rounded-[32px] sm:px-8 sm:pt-8"
              style={{ paddingBottom: insets.bottom + 32 }}>
              <View className="flex-row items-center justify-between gap-3">
                <View className="flex-1 gap-1">
                  <Heading>Settings</Heading>
                  {playing && <Text className="text-ink-soft">Starts next round</Text>}
                </View>
                <IconButton
                  icon={X}
                  iconClassName="text-ink-soft"
                  aria-label="Close"
                  onPress={close}
                />
              </View>
              {save && <WaitSettings save={save} />}
            </View>
          </Moving>
        </View>
      </Modal>
    </>
  );
}
