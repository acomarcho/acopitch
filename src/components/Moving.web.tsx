import { StyleSheet, View, type ViewStyle } from 'react-native';

import type { MovingProps } from './Moving';

const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const useReducedMotion = () => still;

/** The browser can do this itself, which saves the website a big library. */
export function Moving({ motion, style, ...props }: MovingProps) {
  const { animationName, ...timing } = motion;
  // React Native Web has its own name for keyframes, and only reads them from a style sheet.
  const { keyframes } = StyleSheet.create({
    keyframes: { animationKeyframes: animationName } as ViewStyle,
  });
  return <View {...props} style={[style, !still && [timing as ViewStyle, keyframes]]} />;
}
