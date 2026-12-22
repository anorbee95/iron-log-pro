import { Dialog } from 'radix-ui';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}

/** Modal panel: a bottom sheet on phones, a centred dialog on desktop. Used only for deliberate actions. */
export function Sheet({ open, onOpenChange, title, description, children, className }: SheetProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60" />
        <Dialog.Content
          className={cn(
            'fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col rounded-t-[var(--radius-panel)] border border-line-strong bg-surface pb-safe outline-none lg:inset-x-auto lg:bottom-auto lg:left-1/2 lg:top-1/2 lg:w-[min(560px,92vw)] lg:-translate-x-1/2 lg:-translate-y-1/2 lg:rounded-[var(--radius-panel)]',
            className,
          )}
          {...(description ? {} : { 'aria-describedby': undefined })}
        >
          <div className="flex items-center gap-2 border-b border-line px-4 py-2">
            <Dialog.Title className="type-display min-w-0 flex-1 truncate text-2xl">{title}</Dialog.Title>
            <Dialog.Close className="inline-flex size-11 items-center justify-center text-muted" aria-label="Bezárás"><X aria-hidden className="size-5" /></Dialog.Close>
          </div>
          {description ? <Dialog.Description className="px-4 pt-3 text-sm text-muted">{description}</Dialog.Description> : null}
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
