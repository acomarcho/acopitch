import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { Seal } from '@/components/Seal';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { X } from '@/components/ui/icons';
import { Text } from '@/components/ui/text';

/** GitHub sends the file of the newest release straight away, without showing a page. */
const APK = 'https://github.com/acomarcho/acopitch/releases/latest/download/acopitch.apk';

const onAndroidWebsite = Platform.OS === 'web' && /android/i.test(navigator.userAgent);

/** Offers the app to people on the website with an Android phone. Closing it lasts until a refresh. */
export function AppBanner() {
  const [open, setOpen] = useState(onAndroidWebsite);
  if (!open) return null;
  return (
    <View role="region" aria-label="Android app" className="bg-sky px-5 pt-5">
      <View className="mx-auto w-full max-w-xl flex-row items-center gap-3 rounded-[24px] bg-white py-3 pl-3 pr-1.5">
        <View className="h-14 w-14 items-center justify-end overflow-hidden rounded-[18px] border-[3px] border-sky bg-sky">
          <Seal width={44} />
        </View>
        <View className="flex-1">
          <Text className="font-display text-lg leading-6">acopitch app</Text>
          <Text className="text-sm text-ink-faint">Free for Android</Text>
        </View>
        <View className="flex-row items-center">
          {/* React Native has no `href`, but on the web it makes this a real link. */}
          <Button
            {...{ href: APK }}
            role="link"
            aria-label="Download the Android app"
            variant="selected"
            className="rounded-2xl"
            faceClassName="mb-[3px] min-h-11 rounded-2xl px-5 py-2 group-active:mt-[3px]">
            <Text className="text-lg">Get</Text>
          </Button>
          <Pressable
            role="button"
            aria-label="Close"
            onPress={() => setOpen(false)}
            className="h-11 w-11 items-center justify-center rounded-2xl outline-none active:bg-ink/5 web:hover:bg-ink/5 web:focus-visible:ring-4 web:focus-visible:ring-sky-deep">
            <Icon as={X} size={20} strokeWidth={3} className="text-ink-faint" />
          </Pressable>
        </View>
      </View>
    </View>
  );
}
