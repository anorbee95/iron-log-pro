import { InfoLink } from '@/features/knowledge/InfoLink';
import { useState } from 'react';
import { useStats } from '@/app/data/useStats';
import type { PeriodKind } from '@/domain/stats/metrics';
import { BALANCE_PAIRS, INDIRECT_FACTOR, muscleVolume, type MuscleRow } from '@/domain/stats/muscles';
import { cn } from '@/lib/cn';
import { formatNumber, toLocalDate } from '@/lib/format';
import { Page } from '@/ui/components/page';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/ui/components/panel';
import { PeriodPicker, SubNav } from './shared';
import { resolvePeriod } from './period';

const STATUS: Record<MuscleRow['status'], { label: string; cls: string }> = {
  below: { label: 'cél alatt', cls: 'text-warning' },
  within: { label: 'célban', cls: 'text-success' },
  above: { label: 'cél felett', cls: 'text-warning' },
  none: { label: 'nincs cél', cls: 'text-muted' },
};

export function MusclesPage() {
  const stats = useStats();
  const [kind, setKind] = useState<PeriodKind>('week');
  const [offset, setOffset] = useState(0);
  if (!stats) return null;
  const today = toLocalDate(new Date());
  const period = resolvePeriod(kind, offset, today, stats.cycles);
  const rows = period ? muscleVolume(stats.ds, period, today, { priorities: stats.priorities, planned: stats.planned }) : [];
  const max = Math.max(1, ...rows.map((r) => Math.max(r.directPerWeek, r.target?.max ?? 0, r.plannedPerWeek ?? 0)));
  const byKey = new Map(rows.map((r) => [r.key, r]));

  return (
    <Page title="Izomcsoportok" actions={<InfoLink slug="volumen" label="Heti volumen" />} lead="Heti átlagos munkasorozat. Közvetlen = a gyakorlat fő célizma; a közvetett becslés külön szerepel, nem adódik hozzá.">
      <SubNav />
      <PeriodPicker kind={kind} onKind={(k) => { setKind(k); setOffset(0); }} kinds={['week', 'month', 'cycle']} offset={offset} onOffset={setOffset} period={period} canNext={offset < 0} />
      <Panel aria-labelledby="muscles-list">
        <PanelHeader><PanelTitle id="muscles-list">Heti sorozatok izomcsoportonként</PanelTitle></PanelHeader>
        <PanelBody>
          <ul className="flex flex-col divide-y divide-line">
            {rows.map((r) => (
              <li key={r.key} className="grid grid-cols-[minmax(0,9rem)_1fr] items-center gap-x-3 gap-y-1 py-2 text-sm sm:grid-cols-[12rem_1fr_auto]">
                <span className="font-semibold">{r.label}</span>
                <span className="relative h-3 rounded-full bg-raised" aria-hidden>
                  <span className="absolute inset-y-0 left-0 rounded-full bg-accent-ink" style={{ width: `${(r.directPerWeek / max) * 100}%` }} />
                  {r.target?.min != null ? <span className="absolute inset-y-[-3px] w-0.5 bg-text" style={{ left: `${(r.target.min / max) * 100}%` }} /> : null}
                  {r.target?.max != null ? <span className="absolute inset-y-[-3px] w-0.5 bg-text" style={{ left: `${(r.target.max / max) * 100}%` }} /> : null}
                </span>
                <span className="col-span-2 text-muted sm:col-span-1 sm:text-right">
                  <span className="font-semibold text-text tabular-nums">{formatNumber(r.directPerWeek, 1)}</span> közvetlen
                  {r.target ? <> · cél {r.target.min ?? '–'}–{r.target.max ?? '–'} · <span className={cn('font-semibold', STATUS[r.status].cls)}>{STATUS[r.status].label}</span></> : null}
                  {r.plannedPerWeek !== null ? ` · terv ${r.plannedPerWeek}` : ''}
                  {` · közvetett kb. ${formatNumber(r.indirectPerWeek, 1)} · ${formatNumber(r.frequencyPerWeek, 1)}×/hét`}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">Közvetett becslés: a másodlagos izmokra sorozatonként {formatNumber(INDIRECT_FACTOR)} sorozat (mérnöki feltételezés). A terv minden edzésnapját heti egyszer számolja. A függőleges jelek a beállított heti célt mutatják.</p>
        </PanelBody>
      </Panel>
      <Panel aria-labelledby="balance">
        <PanelHeader><PanelTitle id="balance">Izomegyensúly (közvetlen sorozatok)</PanelTitle></PanelHeader>
        <PanelBody>
          <ul className="flex flex-col gap-1 text-sm">
            {BALANCE_PAIRS.map(([a, b]) => {
              const x = byKey.get(a); const y = byKey.get(b);
              if (!x || !y) return null;
              return <li key={a}>{x.label} {formatNumber(x.directPerWeek, 1)} – {y.label} {formatNumber(y.directPerWeek, 1)}{x.directPerWeek && y.directPerWeek ? ` (arány ${formatNumber(x.directPerWeek / y.directPerWeek, 2)})` : ''}</li>;
            })}
          </ul>
        </PanelBody>
      </Panel>
    </Page>
  );
}
