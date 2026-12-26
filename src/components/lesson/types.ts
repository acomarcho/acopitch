import type { Question } from '@/core/questions';
import type { Send } from '@/hooks/useLesson';
import type { LessonState } from '@/services/Lesson';

export interface StepProps {
  readonly state: LessonState;
  readonly question: Question;
  readonly send: Send;
}
