import { CloudAlert, CloudCheck, CloudOff, CloudUpload, HardDrive, LogIn, RefreshCw, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router';
import { useSyncStatus } from '@/app/data/DataProvider';
import { cn } from '@/lib/cn';

interface View {
  icon: LucideIcon;
  short: string;
  long: string;
  tone: 'ok' | 'muted' | 'warn' | 'danger';
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSyncView(): View {
  const s = useSyncStatus();
  if (s.blocked === 'reauth' || s.state === 'auth-required') return { icon: LogIn, short: 'Belépés kell', long: 'A szinkronhoz jelentkezz be újra. Az adataid addig is az eszközön maradnak.', tone: 'warn' };
  if (s.state === 'local-only') return { icon: HardDrive, short: 'Helyi', long: 'Helyi mód: az adatok csak ezen az eszközön vannak.', tone: 'muted' };
  if (s.rejected > 0) return { icon: CloudAlert, short: `${s.rejected} elutasítva`, long: `${s.rejected} módosítást a szerver elutasított. Az adat megmaradt az eszközön.`, tone: 'danger' };
  if (s.state === 'syncing') return { icon: RefreshCw, short: 'Szinkron…', long: 'Szinkronizálás folyamatban.', tone: 'muted' };
  if (s.state === 'offline') return { icon: CloudOff, short: s.pending ? `${s.pending} függő` : 'Offline', long: `Nincs kapcsolat. ${s.pending} módosítás vár feltöltésre, az adatok el vannak mentve az eszközön.`, tone: 'warn' };
  if (s.state === 'error') return { icon: CloudAlert, short: s.pending ? `${s.pending} függő` : 'Hiba', long: `A szinkron nem sikerült. ${s.pending} módosítás vár feltöltésre; automatikusan újrapróbálom.`, tone: 'danger' };
  if (s.pending > 0) return { icon: CloudUpload, short: `${s.pending} függő`, long: `${s.pending} módosítás vár feltöltésre.`, tone: 'warn' };
  return { icon: CloudCheck, short: 'Szinkronban', long: 'Minden módosítás feltöltve.', tone: 'ok' };
}

const TONE = { ok: 'text-muted', muted: 'text-muted', warn: 'text-warning', danger: 'text-danger' } as const;

/** Discreet sync status; links to the data management page. Text always accompanies the icon. */
export function SyncIndicator({ className }: { className?: string }) {
  const v = useSyncView();
  const Icon = v.icon;
  return (
    <Link
      to="/tovabbiak/adatkezeles"
      aria-label={`Szinkron állapota: ${v.long}`}
      title={v.long}
      className={cn('inline-flex h-11 items-center gap-1.5 rounded-[var(--radius-control)] px-2 text-xs font-medium', TONE[v.tone], className)}
    >
      <Icon aria-hidden className="size-[18px]" strokeWidth={1.9} />
      <span>{v.short}</span>
    </Link>
  );
}
