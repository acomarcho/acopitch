import { type ComponentRef, useEffect, useRef } from 'react';
import type { Text } from 'react-native';

/** Moves the focus to a new heading, so screen readers read it out. */
export const useStepFocus = () => {
  const ref = useRef<ComponentRef<typeof Text>>(null);
  useEffect(() => ref.current?.focus(), []);
  return { ref, tabIndex: -1 };
};
