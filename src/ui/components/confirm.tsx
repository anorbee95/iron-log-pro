import { useState, type ReactNode } from 'react';
import { Button, type ButtonProps } from './button';
import { Sheet } from './sheet';

/** A button that asks once before a destructive action. */
export function ConfirmButton({ title, description, confirmLabel = 'Törlés', onConfirm, children, ...props }: Omit<ButtonProps, 'onClick'> & { title: string; description: string; confirmLabel?: string; onConfirm: () => void | Promise<void>; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" {...props} onClick={() => setOpen(true)}>{children}</Button>
      <Sheet open={open} onOpenChange={setOpen} title={title} description={description}>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setOpen(false)}>Mégsem</Button>
          <Button variant="danger" onClick={() => void Promise.resolve(onConfirm()).then(() => setOpen(false))}>{confirmLabel}</Button>
        </div>
      </Sheet>
    </>
  );
}
