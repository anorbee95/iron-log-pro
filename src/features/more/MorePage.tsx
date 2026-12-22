import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { MORE_ITEMS } from '@/app/navigation';
import { Page } from '@/ui/components/page';

export function MorePage() {
  return (
    <Page title="Továbbiak">
      <ul className="overflow-hidden rounded-[var(--radius-panel)] border border-line bg-surface">
        {MORE_ITEMS.map(({ to, label, description, icon: Icon, phase }) => (
          <li key={to} className="border-b border-line last:border-b-0">
            <Link to={to} className="flex min-h-16 items-center gap-4 px-4 py-3 transition-colors hover:bg-raised/60">
              <Icon aria-hidden className="size-6 shrink-0 text-accent-ink" strokeWidth={1.8} />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{label}</span>
                <span className="block text-sm text-muted">{description}</span>
              </span>
              {phase !== null ? <span className="shrink-0 text-xs text-muted">{phase}. fázis</span> : null}
              <ChevronRight aria-hidden className="size-5 shrink-0 text-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </Page>
  );
}
