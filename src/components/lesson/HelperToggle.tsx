import { IconButton } from '@/components/ui/icon-button';
import { Lightbulb } from '@/components/ui/icons';
import { setHelper, useProgress } from '@/hooks/useProgress';

/** Turns the live arrow and the scale button on or off, also for later lessons. */
export function HelperToggle() {
  const on = useProgress()?.helper ?? false;
  return (
    <IconButton
      icon={Lightbulb}
      lit={on}
      iconClassName={on ? 'text-ink' : 'text-ink-faint'}
      aria-label="Helper"
      aria-pressed={on}
      onPress={() => setHelper(!on)}
    />
  );
}
