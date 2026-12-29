import { isCorrect } from '@/core/music';

import type { GuessState } from './GuessLesson';
import type { LessonState } from './Lesson';
import type { MemoryState } from './MemoryLesson';
import type { SessionState } from './Session';

/** From 0 to 1. `settled` says that the question on screen can't be tried again. */
const progressOf = ({ index, phase }: SessionState, total: number, settled: boolean): number => {
  if (phase._tag === 'Intro') return 0;
  if (phase._tag === 'Finished') return 1;
  return (index + (settled ? 1 : 0)) / total;
};

export const lessonProgress = (state: LessonState): number =>
  progressOf(
    state,
    state.questions.length,
    state.phase._tag === 'Result' && isCorrect(state.phase.take)
  );

export const memoryProgress = (state: MemoryState): number =>
  progressOf(
    state,
    state.rounds.length,
    state.phase._tag === 'Result' && state.phase.takes.every(isCorrect)
  );

/** A miss counts too, because this trainer has no second try. */
export const guessProgress = (state: GuessState): number =>
  progressOf(state, state.questions.length, state.phase._tag === 'Result');
