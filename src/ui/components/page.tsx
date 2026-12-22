import type { ReactNode } from 'react';

interface PageProps {
  title: string;
  /** Short supporting line under the title; omit rather than add filler. */
  lead?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}

export function Page({ title, lead, actions, children }: PageProps) {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-8 pt-1 lg:px-8 lg:pt-8">
      <header className="mb-5 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="type-display text-[2.5rem] lg:text-[3.25rem]">{title}</h1>
          {lead ? <p className="mt-2 text-[15px] text-muted">{lead}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 gap-2">{actions}</div> : null}
      </header>
      <div className="flex flex-col gap-4">{children}</div>
    </div>
  );
}
