import type { ViewProps } from 'react-native';
import Animated, {
  type CSSAnimationProperties,
  type CSSTransitionProperties,
  useReducedMotion,
} from 'react-native-reanimated';

/** Written like a CSS animation or transition. In keyframes `transform` must be text. */
export type Motion = Partial<CSSAnimationProperties> & CSSTransitionProperties;
export type MovingProps = ViewProps & { motion: Motion };

export { useReducedMotion };

/** A view that moves, unless the device asks for less motion. It takes no `className`. */
export function Moving({ motion, style, ...props }: MovingProps) {
  const still = useReducedMotion();
  return <Animated.View {...props} style={[style, !still && motion]} />;
}
