import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

/** Flat surface with a hairline border. Hierarchy comes from spacing and type, not shadows. */
export function Panel({ className, ...props }: ComponentProps<'section'>) {
  return <section className={cn('rounded-[var(--radius-panel)] border border-line bg-surface', className)} {...props} />;
}

export function PanelHeader({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('flex items-baseline justify-between gap-3 px-4 pt-4', className)} {...props} />;
}

export function PanelTitle({ className, ...props }: ComponentProps<'h2'>) {
  return <h2 className={cn('type-title text-lg', className)} {...props} />;
}

export function PanelBody({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('p-4', className)} {...props} />;
}
