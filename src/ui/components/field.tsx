import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        'h-12 w-full rounded-[var(--radius-control)] border border-line-strong bg-bg px-3 text-base text-text placeholder:text-muted/70 focus-visible:border-accent-ink aria-[invalid=true]:border-danger',
        className,
      )}
      {...props}
    />
  );
}

export function FieldLabel({ className, ...props }: ComponentProps<'label'>) {
  return <label className={cn('text-sm font-semibold', className)} {...props} />;
}

export function FieldMessage({ tone = 'muted', className, ...props }: ComponentProps<'p'> & { tone?: 'muted' | 'danger' | 'success' }) {
  return <p className={cn('text-sm', tone === 'danger' ? 'text-danger' : tone === 'success' ? 'text-success' : 'text-muted', className)} {...props} />;
}

export function Select({ className, ...props }: ComponentProps<'select'>) {
  return (
    <select
      className={cn('h-11 w-full rounded-[var(--radius-control)] border border-line-strong bg-bg px-3 text-base text-text focus-visible:border-accent-ink', className)}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      className={cn('min-h-24 w-full rounded-[var(--radius-control)] border border-line-strong bg-bg p-3 text-base text-text focus-visible:border-accent-ink aria-[invalid=true]:border-danger', className)}
      {...props}
    />
  );
}

export function Toggle({ label, checked, onChange, className }: { label: string; checked: boolean; onChange: (v: boolean) => void; className?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn('inline-flex h-11 items-center gap-2 rounded-[var(--radius-control)] border px-3 text-sm font-medium transition-colors', checked ? 'border-accent-ink bg-raised text-text' : 'border-line text-muted', className)}
    >
      <span aria-hidden className={cn('size-3 rounded-full border', checked ? 'border-accent-ink bg-accent' : 'border-line-strong')} />
      {label}
    </button>
  );
}
