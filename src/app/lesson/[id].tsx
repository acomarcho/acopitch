import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { CleaningUp } from '@/components/CleaningUp';
import { Comparing } from '@/components/lesson/Comparing';
import { Finished } from '@/components/lesson/Finished';
import { LessonPage } from '@/components/lesson/LessonPage';
import { HelperToggle } from '@/components/lesson/HelperToggle';
import { Intro } from '@/components/lesson/Intro';
import { Asking } from '@/components/lesson/Asking';
import { Result } from '@/components/lesson/Result';
import { Trouble } from '@/components/lesson/Trouble';
import { type Level, LEVELS } from '@/core/levels';
import { type Send, useLesson } from '@/hooks/useLesson';
import { type LessonState, makeLesson } from '@/services/Lesson';

export default function LessonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [run, setRun] = useState(0);
  const level = LEVELS.find((l) => l.id === id);
  if (!level) return <Redirect href="/relative" />;
  return <Lesson key={`${id} ${run}`} level={level} onRestart={() => setRun(run + 1)} />;
}

function Lesson({ level, onRestart }: { level: Level; onRestart: () => void }) {
  const { state, send } = useLesson(makeLesson, level);

  return (
    <LessonPage
      back="/relative"
      progress={progressOf(state)}
      label="Lesson progress"
      action={<HelperToggle />}>
      {state && <Step level={level} state={state} send={send} onRestart={onRestart} />}
    </LessonPage>
  );
}

const progressOf = (state: LessonState | undefined): number => {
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
  level: Level;
  state: LessonState;
  send: Send;
  onRestart: () => void;
}) {
  const { phase } = state;
  if (phase._tag === 'Intro') return <Intro level={level} state={state} send={send} />;
  if (phase._tag === 'Finished') {
    return (
      <Finished result={phase} onRestart={onRestart} onDone={() => router.dismissTo('/relative')} />
    );
  }
  const question = state.questions[state.index];
  if (!question) return null;
  const props = { state, question, send };
  switch (phase._tag) {
    case 'MicOpening':
    case 'Cue':
    case 'Humming':
    case 'Picking':
      return <Asking {...props} phase={phase} />;
    case 'Comparing':
      return <Comparing {...props} take={phase.take} />;
    case 'Result':
      return <Result {...props} take={phase.take} guess={phase.guess} />;
    case 'CleaningUp':
      return <CleaningUp progress={phase.progress} />;
    case 'MicTrouble':
    case 'SoundTrouble':
      return <Trouble error={phase.error} send={send} />;
  }
}
