import { useState } from 'react';
import Svg, { Path } from 'react-native-svg';

import { type Motion, Moving } from '@/components/Moving';
import { SCALE } from '@/core/music';

const WIDTH = 28;
const HEIGHT = 22;

const FADE: Motion = {
  transitionProperty: 'opacity',
  transitionDuration: '150ms',
  transitionTimingFunction: 'ease-in-out',
};
const FADE_AND_SLIDE: Motion = {
  ...FADE,
  transitionProperty: ['opacity', 'left'],
  transitionDuration: ['150ms', '120ms'],
};

/** Points at where the hum is on the scale right now. Hidden while nothing is heard. */
export function HumArrow({ place }: { place: { step: number; right: boolean } | undefined }) {
  const step = place?.step;
  const visible = step !== undefined;
  /** Where it is, or was last. It appears in the right place instead of sliding in from there. */
  const [last, setLast] = useState({ step: 0, visible: false, motion: FADE });
  if (visible !== last.visible || (visible && step !== last.step)) {
    setLast({ step: step ?? last.step, visible, motion: last.visible ? FADE_AND_SLIDE : FADE });
  }
  const color = place?.right ? '#1F8059' : '#7A63C9';

  return (
    <Moving
      motion={last.motion}
      aria-hidden
      pointerEvents="none"
      style={[
        { position: 'absolute', top: '100%', marginTop: 8, marginLeft: -WIDTH / 2 },
        { width: WIDTH, height: HEIGHT },
        { left: `${((last.step + 0.5) / SCALE.length) * 100}%`, opacity: visible ? 1 : 0 },
      ]}>
      <Svg width={WIDTH} height={HEIGHT} viewBox="0 0 28 22">
        <Path
          d="M14 4 24 18H4Z"
          fill={color}
          stroke={color}
          strokeWidth={6}
          strokeLinejoin="round"
        />
      </Svg>
    </Moving>
  );
}
