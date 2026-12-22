import { ToggleGroup } from 'radix-ui';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface SegmentOption<T extends string> {
  value: T;
  label: ReactNode;
  ariaLabel?: string;
}

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: readonly SegmentOption<T>[];
  onChange: (value: T) => void;
  className?: string;
}

/** Single-choice control; a value can't be deselected. Keyboard: arrow keys move, space/enter select. */
export function Segmented<T extends string>({ label, value, options, onChange, className }: SegmentedProps<T>) {
  return (
    <ToggleGroup.Root
      type="single"
      aria-label={label}
      value={value}
      onValueChange={(v) => {
        if (v) onChange(v as T);
      }}
      className={cn('grid auto-cols-fr grid-flow-col gap-1 rounded-[var(--radius-control)] border border-line bg-bg p-1', className)}
    >
      {options.map((o) => (
        <ToggleGroup.Item
          key={o.value}
          value={o.value}
          aria-label={o.ariaLabel}
          className="flex h-11 min-w-0 items-center justify-center gap-2 rounded-[4px] px-2 text-sm font-medium text-muted transition-colors data-[state=on]:bg-raised data-[state=on]:text-text data-[state=on]:shadow-[inset_0_-2px_0_var(--accent-ink)]"
        >
          {o.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
