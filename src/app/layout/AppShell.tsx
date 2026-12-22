import { useWorkoutUpdateHold } from '@/app/data/useWorkout';
import { Search } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router';
import { MORE_ITEMS, PRIMARY_NAV } from '@/app/navigation';
import { cn } from '@/lib/cn';
import { PulseMark } from '@/ui/brand/LogoConcepts';
import { SyncIndicator } from '@/app/data/SyncIndicator';
import { useNotificationSync } from '@/app/data/useNotifications';
import { QuickLogButton } from '@/features/quicklog/QuickLog';
import { InboxBell } from '@/features/notifications/InboxPage';

export function AppShell() {
  useWorkoutUpdateHold();
  useNotificationSync();
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-[var(--radius-control)] focus:bg-accent focus:px-3 focus:py-2 focus:text-on-accent">
        Ugrás a tartalomra
      </a>
      <NavRail />
      <main id="main" tabIndex={-1} className="min-w-0 pt-safe pb-[calc(4.75rem+env(safe-area-inset-bottom))] outline-none lg:pb-0">
        <div className="flex h-11 items-center justify-end px-2 lg:hidden">
          <QuickLogButton />
          <Link to="/kereses" aria-label="Keresés" className="inline-flex size-11 items-center justify-center text-muted"><Search aria-hidden className="size-5" /></Link>
          <InboxBell />
          <SyncIndicator />
        </div>
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}

function BottomNav() {
  return (
    <nav aria-label="Fő navigáció" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-safe lg:hidden">
      <ul className="grid grid-cols-5">
        {PRIMARY_NAV.map(({ to, label, icon: Icon, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end ?? false}
              className={({ isActive }) =>
                cn(
                  'relative flex h-[4.25rem] flex-col items-center justify-center gap-1 text-[11.5px] font-medium tracking-[0.01em] transition-colors',
                  isActive
                    ? 'text-text before:absolute before:top-0 before:h-[3px] before:w-9 before:rounded-b-sm before:bg-accent-ink'
                    : 'text-muted',
                )
              }
            >
              <Icon aria-hidden className="size-[22px]" strokeWidth={1.9} />
              <span>{label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function NavRail() {
  const railLink = ({ isActive }: { isActive: boolean }) =>
    cn(
      'relative flex h-11 items-center gap-3 rounded-[var(--radius-control)] px-3 text-[15px] font-medium transition-colors',
      isActive
        ? 'bg-raised text-text before:absolute before:left-0 before:top-2 before:h-7 before:w-[3px] before:rounded-r-sm before:bg-accent-ink'
        : 'text-muted hover:bg-raised/60 hover:text-text',
    );
  return (
    <aside className="sticky top-0 hidden h-dvh flex-col gap-6 overflow-y-auto border-r border-line bg-surface px-3 py-6 lg:flex">
      <div className="flex items-center gap-3 px-2">
        <PulseMark title="Iron Log Pro" className="size-9 text-text" />
        <span className="type-title text-xl">
          Iron Log <span className="text-muted">Pro</span>
        </span>
      </div>
      <div className="flex items-center gap-1">
        <Link to="/kereses" className="flex h-11 min-w-0 flex-1 items-center gap-3 rounded-[var(--radius-control)] border border-line px-3 text-sm text-muted hover:text-text">
          <Search aria-hidden className="size-4" /> Keresés
        </Link>
        <QuickLogButton />
        <InboxBell />
      </div>
      <nav aria-label="Fő navigáció" className="flex flex-col gap-1">
        {PRIMARY_NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end ?? false} className={railLink}>
            <Icon aria-hidden className="size-5" strokeWidth={1.9} />
            {label}
          </NavLink>
        ))}
      </nav>
      <nav aria-label="Továbbiak gyorselérés" className="flex flex-col gap-1 border-t border-line pt-4">
        {MORE_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className={railLink}>
            <Icon aria-hidden className="size-[18px]" strokeWidth={1.9} />
            <span className="truncate text-sm">{label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto border-t border-line pt-3">
        <SyncIndicator />
      </div>
    </aside>
  );
}
