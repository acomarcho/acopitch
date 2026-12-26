import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { Pressable, View } from 'react-native';

import { TextClassContext } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/** The darker layer below the face. Pressing pushes the face down onto it. */
const edge = cva(
  'group rounded-[22px] outline-none web:focus-visible:ring-4 web:focus-visible:ring-sky-deep',
  {
    variants: {
      variant: {
        primary: 'bg-coral-edge',
        good: 'bg-mint-edge',
        plain: 'bg-line-edge',
        selected: 'bg-ocean-edge',
      },
    },
    defaultVariants: { variant: 'primary' },
  }
);

const face = cva(
  'mb-[5px] min-h-[54px] flex-row items-center justify-center gap-2.5 rounded-[22px] px-5 py-3 group-active:mb-0 group-active:mt-[5px]',
  {
    variants: {
      variant: {
        primary: 'bg-coral',
        good: 'bg-mint',
        plain: 'border-2 border-line bg-white',
        selected: 'bg-ocean',
      },
    },
    defaultVariants: { variant: 'primary' },
  }
);

const label = cva('font-display text-xl', {
  variants: {
    variant: {
      primary: 'text-white',
      good: 'text-white',
      plain: 'text-ink',
      selected: 'text-white',
    },
  },
  defaultVariants: { variant: 'primary' },
});

type ButtonProps = Omit<React.ComponentProps<typeof Pressable>, 'children'> &
  VariantProps<typeof edge> & { children: React.ReactNode; faceClassName?: string };

export function Button({ className, faceClassName, variant, children, ...props }: ButtonProps) {
  return (
    <TextClassContext.Provider value={label({ variant })}>
      <Pressable
        role="button"
        className={cn(edge({ variant }), props.disabled && 'opacity-40', className)}
        {...props}>
        <View className={cn(face({ variant }), faceClassName)}>{children}</View>
      </Pressable>
    </TextClassContext.Provider>
  );
}

/** A button without a box, for the less important choice. */
export function QuietButton({
  className,
  children,
  ...props
}: Omit<ButtonProps, 'variant' | 'faceClassName'>) {
  return (
    <TextClassContext.Provider value="font-strong text-base text-ink-soft">
      <Pressable
        role="button"
        className={cn(
          'min-h-12 flex-row items-center justify-center gap-2 rounded-2xl px-4 outline-none active:bg-ink/5 web:hover:bg-ink/5 web:focus-visible:ring-4 web:focus-visible:ring-sky-deep',
          className
        )}
        {...props}>
        {children}
      </Pressable>
    </TextClassContext.Provider>
  );
}
