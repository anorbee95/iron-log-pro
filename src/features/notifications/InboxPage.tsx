import { Bell } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { useData } from '@/app/data/DataProvider';
import { useTable } from '@/app/data/useTable';
import type { NotificationsRow } from '@/data/schema/types.gen';
import { unreadCount } from '@/domain/home/notifications';
import { cn } from '@/lib/cn';
import { Button } from '@/ui/components/button';
import { Page } from '@/ui/components/page';

type Payload = { key?: string; title?: string; body?: string; link?: string };

/** One row per key (two devices may derive the same item); the earliest wins. */
function dedupe(rows: readonly NotificationsRow[]): NotificationsRow[] {
  const by = new Map<string, NotificationsRow>();
  for (const r of [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    const k = (r.payload as Payload | null)?.key ?? r.id;
    if (!by.has(k)) by.set(k, r);
  }
  return [...by.values()].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function InboxPage() {
  const { store } = useData();
  const rows = useTable('notifications');
  const navigate = useNavigate();
  if (!rows) return null;
  const list = dedupe(rows);
  const markRead = (r: NotificationsRow) => (r.read_at ? Promise.resolve() : store.put('notifications', { ...r, read_at: new Date().toISOString() }));
  const markAll = async () => {
    const unread = rows.filter((r) => r.read_at === null);
    if (unread.length) await store.putBatch(unread.map((r) => ({ table: 'notifications' as const, data: { ...r, read_at: new Date().toISOString() } })));
  };
  return (
    <Page title="Értesítések" lead="Rekordok, mérföldkövek, Iron Coach összegzések és emlékeztetők. Hang és rezgés nincs.">
      <div className="flex flex-wrap items-center gap-2">
        <p className="flex-1 text-sm text-muted">{unreadCount(rows) ? `${unreadCount(rows)} olvasatlan` : 'Nincs olvasatlan értesítés.'}</p>
        {unreadCount(rows) ? <Button variant="secondary" onClick={() => void markAll()}>Mind olvasott</Button> : null}
        <Button asChild variant="ghost"><Link to="/tovabbiak/beallitasok#ertesitesek">Beállítások</Link></Button>
      </div>
      {list.length === 0 ? <p className="text-sm text-muted">Még nincs értesítés.</p> : (
        <ul className="flex flex-col divide-y divide-line rounded-[var(--radius-panel)] border border-line bg-surface">
          {list.map((r) => {
            const p = (r.payload ?? {}) as Payload;
            return (
              <li key={r.id}>
                <button type="button" onClick={() => void markRead(r).then(() => { if (p.link) void navigate(p.link); })} className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-raised/60">
                  <span aria-hidden className={cn('mt-1.5 size-2.5 shrink-0 rounded-full', r.read_at ? 'bg-transparent' : 'bg-accent-ink')} />
                  <span className="min-w-0 flex-1">
                    <span className={cn('block', r.read_at ? 'text-muted' : 'font-semibold')}>{p.title ?? r.kind}<span className="sr-only">{r.read_at ? ' (olvasott)' : ' (olvasatlan)'}</span></span>
                    {p.body ? <span className="block text-sm text-muted">{p.body}</span> : null}
                    <span className="block text-xs text-muted">{r.created_at.slice(0, 10)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Page>
  );
}

export function InboxBell() {
  const rows = useTable('notifications');
  const n = rows ? unreadCount(dedupe(rows)) : 0;
  return (
    <Link to="/ertesitesek" aria-label={n ? `Értesítések, ${n} olvasatlan` : 'Értesítések'} className="relative inline-flex size-11 items-center justify-center text-muted hover:text-text">
      <Bell aria-hidden className="size-5" />
      {n ? <span aria-hidden className="absolute right-1.5 top-1.5 min-w-4 rounded-full bg-accent px-1 text-center text-[10px] font-bold leading-4 text-on-accent">{n > 9 ? '9+' : n}</span> : null}
    </Link>
  );
}
