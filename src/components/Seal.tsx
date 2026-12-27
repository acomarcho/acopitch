import { type ReactNode, useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

export type SealMood = 'smile' | 'listen' | 'sing' | 'think' | 'sleep' | 'wash';

/** Something small to tell two seals apart. */
export type SealOutfit = 'bow' | 'bow-tie';

const OUTLINE = {
  stroke: '#7A5A60',
  strokeWidth: 4.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;
const DARK = '#3B2340';
const HEADBAND = 'M42 118C42 60 84 28 140 28s98 32 98 90';

const Eyes = ({ mood }: { mood: SealMood }) => {
  if (mood === 'listen' || mood === 'wash') {
    return (
      <Path
        fill="none"
        {...OUTLINE}
        stroke={DARK}
        d="M93 122c4-7 14-7 18 0M169 122c4-7 14-7 18 0"
      />
    );
  }
  if (mood === 'sleep') {
    return (
      <Path
        fill="none"
        {...OUTLINE}
        stroke={DARK}
        d="M93 119c4 6 14 6 18 0M169 119c4 6 14 6 18 0"
      />
    );
  }
  const look = mood === 'think' ? { dx: 4, dy: -4 } : { dx: 0, dy: 0 };
  return (
    <G fill={DARK}>
      <Ellipse cx={102 + look.dx} cy={121 + look.dy} rx={6.5} ry={7.5} />
      <Ellipse cx={178 + look.dx} cy={121 + look.dy} rx={6.5} ry={7.5} />
    </G>
  );
};

const Mouth = ({ mood }: { mood: SealMood }) => {
  if (mood === 'sing') {
    return (
      <>
        <Path
          {...OUTLINE}
          stroke={DARK}
          fill="#C9505C"
          d="M125 145c0-6 30-6 30 0 0 15-6 24-15 24s-15-9-15-24Z"
        />
        <Path fill="#FFB3AE" d="M130 159c4-5 16-5 20 0-2 5-6 8-10 8s-8-3-10-8Z" />
      </>
    );
  }
  return <Path fill="none" {...OUTLINE} stroke={DARK} d="M128 139c1 7 10 7 12 0 2 7 11 7 12 0" />;
};

/** Soap suds on the head, back to front, and a few loose bubbles. */
const SUDS = [
  { cx: 92, cy: 52, r: 21 },
  { cx: 188, cy: 52, r: 21 },
  { cx: 118, cy: 36, r: 25 },
  { cx: 164, cy: 36, r: 25 },
  { cx: 140, cy: 46, r: 27 },
];
const BUBBLES = [
  { cx: 38, cy: 58, r: 11 },
  { cx: 58, cy: 24, r: 7 },
  { cx: 240, cy: 40, r: 13 },
  { cx: 216, cy: 14, r: 6 },
];

const Foam = () => (
  <>
    {SUDS.map((spot) => (
      <Circle key={spot.cx} {...OUTLINE} {...spot} fill="#EAF7FD" />
    ))}
    {/* Covers the outlines inside, so the suds become one soft cloud. */}
    {SUDS.map((spot) => (
      <Circle key={spot.cx} {...spot} r={spot.r - 2} fill="#EAF7FD" />
    ))}
    {BUBBLES.map((spot) => (
      <Circle
        key={spot.cx}
        {...spot}
        fill="#fff"
        fillOpacity={0.55}
        stroke="#fff"
        strokeWidth={3}
      />
    ))}
  </>
);

const RIBBON = 'M0 0C-14-20-40-24-42-12v24c2 12 28 8 42-12C14-20 40-24 42-12v24C40 24 14 20 0 0Z';

const Outfit = ({ outfit }: { outfit: SealOutfit }) => {
  const look =
    outfit === 'bow'
      ? { fill: '#FF8F88', transform: 'translate(206 50) rotate(28)' }
      : { fill: '#4FA8CC', transform: 'translate(140 171) scale(0.9)' };
  return (
    <G transform={look.transform}>
      <Path {...OUTLINE} fill={look.fill} d={RIBBON} />
      <Ellipse {...OUTLINE} cx={0} cy={0} rx={10} ry={11} fill={look.fill} />
    </G>
  );
};

/** The mascot: a small, squishy white seal who loves singing. It peeks over whatever is below it. */
export function Seal({
  mood = 'smile',
  width = 200,
  outfit,
}: {
  mood?: SealMood;
  width?: number;
  outfit?: SealOutfit;
}) {
  const breath = useSharedValue(0);
  useEffect(() => {
    breath.value = withRepeat(
      withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
  }, [breath]);
  const breathing = useAnimatedStyle(() => ({
    transformOrigin: 'bottom',
    transform: [{ scaleY: 1 + breath.value * 0.025 }, { scaleX: 1 - breath.value * 0.008 }],
  }));
  const headphones = mood === 'listen' || mood === 'sing';

  return (
    <Animated.View style={[{ width, height: width * 0.75 }, breathing]} aria-hidden>
      <Svg width="100%" height="100%" viewBox="0 0 280 210">
        <Path
          {...OUTLINE}
          fill="#fff"
          d="M26 214c-10-44-6-88 18-122 22-32 56-48 96-48s74 16 96 48c24 34 28 78 18 122"
        />
        {headphones && (
          <>
            <Path
              fill="none"
              stroke="#7A5A60"
              strokeWidth={20}
              strokeLinecap="round"
              d={HEADBAND}
            />
            <Path
              fill="none"
              stroke="#FF8F88"
              strokeWidth={11}
              strokeLinecap="round"
              d={HEADBAND}
            />
            <Rect {...OUTLINE} x={20} y={98} width={34} height={54} rx={17} fill="#FF8F88" />
            <Rect {...OUTLINE} x={226} y={98} width={34} height={54} rx={17} fill="#FF8F88" />
          </>
        )}
        <Eyes mood={mood} />
        <G fill="#FFC4BF">
          <Ellipse cx={82} cy={140} rx={14} ry={8} />
          <Ellipse cx={198} cy={140} rx={14} ry={8} />
        </G>
        <Ellipse cx={140} cy={128} rx={7.5} ry={5} fill={DARK} />
        <Mouth mood={mood} />
        {mood === 'wash' && <Foam />}
        {outfit && <Outfit outfit={outfit} />}
        {mood === 'smile' && !outfit && (
          <Path fill="#fff" {...OUTLINE} d="M222 172c14-18 34-24 42-14 7 10-6 28-28 36" />
        )}
        {mood === 'think' && (
          <Path fill="#fff" {...OUTLINE} d="M172 214c-8-18-14-36-2-42 12-5 24 12 28 42" />
        )}
      </Svg>
    </Animated.View>
  );
}

/** The seal looking out of a round patch of sky. `children` go on top, such as a ring. */
export function SealBubble({
  mood,
  size = 176,
  children,
}: {
  mood: SealMood;
  size?: number;
  children?: ReactNode;
}) {
  return (
    <View
      className="items-center justify-end overflow-hidden rounded-full bg-sky"
      style={{ width: size, height: size }}>
      <Seal mood={mood} width={size * 0.8} />
      {children}
    </View>
  );
}
