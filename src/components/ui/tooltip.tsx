import { type ComponentRef, useRef, useState } from 'react';
import { Modal, Pressable, useWindowDimensions, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { CircleHelp } from '@/components/ui/icons';
import { Text } from '@/components/ui/text';

const WIDTH = 232;
/** The same space the pages keep to the edge of the screen. */
const MARGIN = 20;
const ARROW = 14;

/** A question mark that explains the thing next to it in a small bubble. */
export function Tooltip({ about, children }: { about: string; children: string }) {
  const button = useRef<ComponentRef<typeof View>>(null);
  const window = useWindowDimensions();
  /** The middle of the question mark's top edge. The bubble shows while this is set. */
  const [spot, setSpot] = useState<{ x: number; y: number }>();
  const close = () => setSpot(undefined);

  const open = () =>
    button.current?.measureInWindow((x, y, width) => setSpot({ x: x + width / 2, y }));

  const left = spot
    ? Math.max(MARGIN, Math.min(spot.x - WIDTH / 2, window.width - MARGIN - WIDTH))
    : 0;
  return (
    <>
      {/* The negative margin gives fingers a big target without pushing the row apart. */}
      <Pressable
        ref={button}
        role="button"
        aria-label={`About ${about}`}
        onPress={open}
        className="-m-3 h-11 w-11 items-center justify-center rounded-2xl outline-none active:bg-ink/5 web:hover:bg-ink/5 web:focus-visible:ring-4 web:focus-visible:ring-sky-deep">
        <Icon as={CircleHelp} size={20} strokeWidth={2.5} className="text-ink-faint" />
      </Pressable>
      <Modal
        visible={spot !== undefined}
        transparent
        animationType="fade"
        aria-label={about}
        onRequestClose={close}>
        {/* A tap anywhere closes it. */}
        <Pressable
          role="button"
          aria-label={`${children}. Close`}
          onPress={close}
          className="flex-1 outline-none web:cursor-default">
          {spot && (
            <View
              className="absolute top-0 justify-end"
              style={{ left, width: WIDTH, height: spot.y }}>
              <View className="rounded-[20px] bg-ink px-5 py-4">
                <Text className="text-white">{children}</Text>
              </View>
              <View
                className="-mt-2 rotate-45 rounded-[3px] bg-ink"
                style={{ width: ARROW, height: ARROW, marginLeft: spot.x - left - ARROW / 2 }}
              />
            </View>
          )}
        </Pressable>
      </Modal>
    </>
  );
}
