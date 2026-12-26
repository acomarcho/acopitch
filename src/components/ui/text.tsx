import * as React from 'react';
import { Platform, Text as RNText } from 'react-native';

import { cn } from '@/lib/utils';

/** Lets a button set the text style of whatever it holds. */
export const TextClassContext = React.createContext<string | undefined>(undefined);

export function Text({ className, ...props }: React.ComponentProps<typeof RNText>) {
  const inherited = React.useContext(TextClassContext);
  return <RNText className={cn('font-body text-base text-ink', inherited, className)} {...props} />;
}

export function Heading({ className, ...props }: React.ComponentProps<typeof RNText>) {
  return (
    <RNText role="heading" className={cn('font-display text-2xl text-ink', className)} {...props} />
  );
}

/** The heading of a new step. It takes the focus, so screen readers read it out on the web. */
export function StepHeading({ className, ...props }: React.ComponentProps<typeof RNText>) {
  const heading = React.useRef<React.ComponentRef<typeof RNText>>(null);
  React.useEffect(() => {
    if (Platform.OS === 'web') heading.current?.focus();
  }, []);
  return (
    <Heading
      ref={heading}
      {...(Platform.OS === 'web' ? { tabIndex: -1 } : {})}
      className={cn('web:outline-none', className)}
      {...props}
    />
  );
}
