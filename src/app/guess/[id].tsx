import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { CleaningUp } from '@/components/CleaningUp';
import { GuessIntro } from '@/components/guess/GuessIntro';
import { Guessing } from '@/components/guess/Guessing';
import { Finished } from '@/components/lesson/Finished';
import { LessonPage } from '@/components/lesson/LessonPage';
import { Trouble } from '@/components/lesson/Trouble';
import { GUESS_LEVELS, type GuessLevel } from '@/core/guess';
import { type SendGuess, useLesson } from '@/hooks/useLesson';
import { type GuessState, makeGuessLesson } from '@/services/GuessLesson';

export default function GuessScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [run, setRun] = useState(0);
  const level = GUESS_LEVELS.find((l) => l.id === id);
  if (!level) return <Redirect href="/guess" />;
  return <Guess key={`${id} ${run}`} level={level} onRestart={() => setRun(run + 1)} />;
}

function Guess({ level, onRestart }: { level: GuessLevel; onRestart: () => void }) {
  const { state, send } = useLesson(makeGuessLesson, level);
  return (
    <LessonPage back="/guess" progress={progressOf(state)} label="Lesson progress">
      {state && <Step level={level} state={state} send={send} onRestart={onRestart} />}
    </LessonPage>
  );
}

const progressOf = (state: GuessState | undefined): number => {
  if (!state || state.phase._tag === 'Intro') return 0;
  if (state.phase._tag === 'Finished') return 1;
  return (state.index + (state.phase._tag === 'Result' ? 1 : 0)) / state.questions.length;
};

function Step({
  level,
  state,
  send,
  onRestart,
}: {
  level: GuessLevel;
  state: GuessState;
  send: SendGuess;
  onRestart: () => void;
}) {
  const { phase } = state;
  switch (phase._tag) {
    case 'Intro':
      return <GuessIntro level={level} state={state} send={send} />;
    case 'Guessing':
    case 'Result': {
      const question = state.questions[state.index];
      return (
        question && (
          <Guessing level={level} state={state} question={question} phase={phase} send={send} />
        )
      );
    }
    case 'CleaningUp':
      return <CleaningUp progress={phase.progress} />;
    case 'Finished':
      return (
        <Finished result={phase} onRestart={onRestart} onDone={() => router.dismissTo('/guess')} />
      );
    case 'SoundTrouble':
      return <Trouble error={phase.error} send={send} />;
    // This trainer never opens the microphone.
    case 'MicOpening':
    case 'MicTrouble':
      return null;
  }
}
