import { type Direction, directionOf, isCorrect, type Take } from '@/core/music';

const DIRECTION_WORDS: Record<Direction, string> = { higher: 'too high', lower: 'too low' };

/** One semitone is the step between two neighbouring piano keys. */
export const describeTake = (take: Take): string => {
  const size = Math.abs(take.offset);
  const way = DIRECTION_WORDS[directionOf(take)];
  if (isCorrect(take)) return size < 0.15 ? 'Spot on' : `Just a touch ${way}`;
  const keys = Math.round(size);
  return size < 0.95
    ? `Almost 1 piano key ${way}`
    : `About ${keys} piano key${keys === 1 ? '' : 's'} ${way}`;
};
