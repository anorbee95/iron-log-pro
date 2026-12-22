import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import type { Period, PeriodKind } from '@/domain/stats/metrics';
import { KIND_LABELS } from './period';
import { Button } from '@/ui/components/button';
import { Segmented } from '@/ui/components/segmented';


export function PeriodPicker({ kind, onKind, offset, onOffset, period, kinds = ['week', 'month', 'year', 'cycle'], canNext, label = 'Időszak' }: {
  kind: PeriodKind; onKind?: (k: PeriodKind) => void; offset: number; onOffset: (o: number) => void; period: Period | null; kinds?: PeriodKind[]; canNext: boolean; label?: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      {onKind ? <Segmented label={label} value={kind} onChange={onKind} options={kinds.map((k) => ({ value: k, label: KIND_LABELS[k] }))} /> : null}
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" aria-label="Előző időszak" onClick={() => onOffset(offset - 1)} disabled={kind === 'cycle' && !period}><ChevronLeft aria-hidden /></Button>
        <p className="min-w-0 flex-1 text-center text-[15px] font-semibold" aria-live="polite">{period?.label ?? 'Nincs ilyen ciklus'}</p>
        <Button variant="ghost" size="icon" aria-label="Következő időszak" onClick={() => onOffset(offset + 1)} disabled={!canNext}><ChevronRight aria-hidden /></Button>
      </div>
    </div>
  );
}

export function SubNav() {
  const items = [
    ['/fejlodes', 'Áttekintés'], ['/fejlodes/test', 'Test'], ['/fejlodes/fotok', 'Fotók'], ['/fejlodes/osszegzes', 'Heti összegzés'], ['/fejlodes/gyakorlatok', 'Gyakorlatok'], ['/fejlodes/rekordok', 'Rekordok'], ['/fejlodes/izmok', 'Izomcsoportok'], ['/fejlodes/jelentesek', 'Jelentések'], ['/fejlodes/export', 'Export'],
  ] as const;
  return (
    <nav aria-label="Fejlődés részei" className="-mx-4 overflow-x-auto px-4 lg:mx-0 lg:px-0">
      <ul className="flex gap-1">
        {items.map(([to, label]) => (
          <li key={to}><Button asChild variant="ghost" className="text-sm"><Link to={to}>{label}</Link></Button></li>
        ))}
      </ul>
    </nav>
  );
}

