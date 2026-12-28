import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { CleaningUp } from '@/components/CleaningUp';
import { Finished } from '@/components/lesson/Finished';
import { LessonPage } from '@/components/lesson/LessonPage';
import { Trouble } from '@/components/lesson/Trouble';
import { MemoryIntro } from '@/components/memory/MemoryIntro';
import { MemoryResult } from '@/components/memory/MemoryResult';
import { Recall } from '@/components/memory/Recall';
import { RoundSettings } from '@/components/memory/RoundSettings';
import { type Stage, STAGES } from '@/core/memory';
import { type SendMemory, useLesson } from '@/hooks/useLesson';
import { makeMemoryLesson, type MemoryState } from '@/services/MemoryLesson';

export default function MemoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [run, setRun] = useState(0);
  const stage = STAGES.find((s) => s.id === id);
  if (!stage) return <Redirect href="/memory" />;
  return <Memory key={`${id} ${run}`} stage={stage} onRestart={() => setRun(run + 1)} />;
}

function Memory({ stage, onRestart }: { stage: Stage; onRestart: () => void }) {
  const { state, send } = useLesson(makeMemoryLesson, stage);

  return (
    <LessonPage
      back="/memory"
      progress={progressOf(state)}
      label="Stage progress"
      action={<RoundSettings playing={isPlaying(state)} />}>
      {state && <Step stage={stage} state={state} send={send} onRestart={onRestart} />}
    </LessonPage>
  );
}

const isPlaying = (state: MemoryState | undefined): boolean =>
  state !== undefined && state.phase._tag !== 'Intro' && state.phase._tag !== 'Finished';

const progressOf = (state: MemoryState | undefined): number => {
  if (!state || state.phase._tag === 'Intro') return 0;
  if (state.phase._tag === 'Finished') return 1;
  return (state.index + (state.phase._tag === 'Result' ? 1 : 0)) / state.rounds.length;
};

function Step({
  stage,
  state,
  send,
  onRestart,
}: {
  stage: Stage;
  state: MemoryState;
  send: SendMemory;
  onRestart: () => void;
}) {
  const { phase } = state;
  if (phase._tag === 'Intro') return <MemoryIntro stage={stage} send={send} />;
  if (phase._tag === 'Finished') {
    return (
      <Finished result={phase} onRestart={onRestart} onDone={() => router.dismissTo('/memory')} />
    );
  }
  const round = state.rounds[state.index];
  if (!round) return null;
  switch (phase._tag) {
    case 'MicOpening':
    case 'Remember':
    case 'Distract':
    case 'Humming':
    case 'Picking':
      return <Recall state={state} round={round} phase={phase} send={send} />;
    case 'Result':
      return <MemoryResult state={state} takes={phase.takes} send={send} />;
    case 'CleaningUp':
      return <CleaningUp progress={phase.progress} />;
    case 'MicTrouble':
    case 'SoundTrouble':
      return <Trouble error={phase.error} send={send} />;
  }
}
