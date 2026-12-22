import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface EmptyStateProps {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ title, children, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-start gap-3 rounded-[var(--radius-panel)] border border-dashed border-line-strong p-5', className)}>
      <p className="type-title text-lg">{title}</p>
      {children ? <div className="max-w-prose text-[15px] leading-relaxed text-muted">{children}</div> : null}
      {action}
    </div>
  );
}
