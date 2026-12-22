import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useStats } from '@/app/data/useStats';
import { monthCalendar, periodMetrics, periodOf, sessionTimes, type DayStatus, type PeriodKind, type PeriodMetrics } from '@/domain/stats/metrics';
import { cn } from '@/lib/cn';
import { formatDuration, formatKg, formatNumber, toLocalDate } from '@/lib/format';
import { Button } from '@/ui/components/button';
import { EmptyState } from '@/ui/components/empty-state';
import { Toggle } from '@/ui/components/field';
import { Page } from '@/ui/components/page';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/ui/components/panel';
import { PeriodPicker, SubNav } from './shared';
import { resolvePeriod } from './period';

interface Tile { key: string; label: string; value: (m: PeriodMetrics) => string; note?: (m: PeriodMetrics) => string | null }

// Fixed dashboard (ILP-07-06): always the same cards in the same order; no pinned or favourite charts.
const TILES: Tile[] = [
  { key: 'workouts', label: 'Tervezett edzés', value: (m) => String(m.plannedWorkouts), note: (m) => (m.partialWorkouts ? `${m.partialWorkouts} részleges` : null) },
  { key: 'spont', label: 'Spontán edzés', value: (m) => String(m.spontaneousWorkouts) },
  { key: 'time', label: 'Edzésidő', value: (m) => formatDuration(m.durationSeconds) },
  { key: 'sets', label: 'Munkasorozat', value: (m) => String(m.workSets) },
  { key: 'reps', label: 'Ismétlés', value: (m) => String(m.reps) },
  { key: 'volume', label: 'Volumen', value: (m) => formatKg(m.volumeKg) },
  { key: 'rir', label: 'Átlagos RIR', value: (m) => (m.avgRir === null ? '–' : formatNumber(m.avgRir, 1)), note: (m) => (m.avgRir === null ? 'nincs rögzítve' : `${m.rirSamples} sorozatból`) },
  { key: 'rest', label: 'Átlagos pihenő', value: (m) => (m.avgRestSeconds === null ? '–' : formatDuration(m.avgRestSeconds)), note: (m) => (m.avgRestSeconds === null ? 'nincs mérve' : m.restUnknown ? `${m.restUnknown} ismeretlen` : null) },
  { key: 'plan', label: 'Tervteljesítés', value: (m) => (m.completionPct === null ? '–' : `${m.completionPct} %`), note: (m) => (m.completionPct === null ? 'nincs lezárt tervezett nap' : `${m.completedDays} kész · ${m.skippedDays} kihagyva`) },
  { key: 'limit', label: 'Időkeret-túllépés', value: (m) => String(m.overTimeLimit) },
  { key: 'consistency', label: 'Aktív hetek', value: (m) => `${m.activeWeeks}/${m.weeks}` },
];

const STATUS: Record<DayStatus, { label: string; cls: string }> = {
  completed: { label: 'teljesített', cls: 'bg-accent' },
  partial: { label: 'részleges', cls: 'border-2 border-accent-ink' },
  spontaneous: { label: 'spontán', cls: 'bg-[var(--series-1)]' },
  skipped: { label: 'kihagyott', cls: 'border-2 border-dashed border-muted' },
  planned: { label: 'tervezett', cls: 'border border-line-strong' },
  none: { label: '', cls: '' },
};

export function ProgressPage() {
  const stats = useStats();
  const today = toLocalDate(new Date());
  const [kind, setKind] = useState<PeriodKind>('week');
  const [offset, setOffset] = useState(0);
  const [compare, setCompare] = useState(false);
  const [offset2, setOffset2] = useState(-1);
  const [month, setMonth] = useState(0);
  const [day, setDay] = useState<string | null>(null);
  if (!stats) return null;
  const period = resolvePeriod(kind, offset, today, stats.cycles);
  const period2 = compare ? resolvePeriod(kind, offset2, today, stats.cycles) : null;
  const m = period ? periodMetrics(stats.ds, period, today) : null;
  const m2 = period2 ? periodMetrics(stats.ds, period2, today) : null;
  const monthStart = periodOf('month', today, month).start;
  const cal = monthCalendar(stats.ds, monthStart, today, stats.plannedWeekdays);
  const selected = day ? cal.find((d) => d.date === day) : null;
  const changeKind = (k: PeriodKind) => { setKind(k); setOffset(0); setOffset2(-1); };

  return (
    <Page title="Fejlődés">
      <SubNav />
      {stats.ds.sessions.length === 0 ? (
        <EmptyState title="Még nincs rögzített edzés" action={<Button asChild size="lg"><Link to="/edzes">Edzés indítása</Link></Button>}>
          A statisztika a befejezett edzésekből készül. Becsült vagy kitalált adat nem jelenik meg.
        </EmptyState>
      ) : null}
      <Panel aria-labelledby="period-title">
        <PanelHeader><PanelTitle id="period-title">Időszak</PanelTitle></PanelHeader>
        <PanelBody className="flex flex-col gap-4">
          <PeriodPicker kind={kind} onKind={changeKind} offset={offset} onOffset={setOffset} period={period} canNext={offset < 0} />
          <Toggle className="self-start" label="Összevetés egy másik időszakkal" checked={compare} onChange={setCompare} />
          {compare ? <PeriodPicker kind={kind} offset={offset2} onOffset={setOffset2} period={period2} canNext={offset2 < 0} /> : null}
          {m ? (
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {TILES.map((tile) => (
                <div key={tile.key} className="rounded-[var(--radius-control)] border border-line p-3">
                  <dt className="text-xs font-semibold text-muted">{tile.label}</dt>
                  <dd className="type-display mt-1 text-3xl tabular-nums">{tile.value(m)}</dd>
                  {tile.note?.(m) ? <dd className="text-xs text-muted">{tile.note(m)}</dd> : null}
                  {m2 ? <dd className="mt-1 border-t border-line pt-1 text-xs text-muted">Összevetés: <span className="font-semibold text-text tabular-nums">{tile.value(m2)}</span></dd> : null}
                </div>
              ))}
            </dl>
          ) : <p className="text-sm text-muted">Nincs mezociklus, ezért ciklus szerinti nézet sem.</p>}
        </PanelBody>
      </Panel>

      <Panel aria-labelledby="calendar-title">
        <PanelHeader><PanelTitle id="calendar-title">Naptár</PanelTitle></PanelHeader>
        <PanelBody className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" aria-label="Előző hónap" onClick={() => { setMonth(month - 1); setDay(null); }}><ChevronLeft aria-hidden /></Button>
            <p className="flex-1 text-center font-semibold">{periodOf('month', today, month).label}</p>
            <Button variant="ghost" size="icon" aria-label="Következő hónap" onClick={() => { setMonth(month + 1); setDay(null); }}><ChevronRight aria-hidden /></Button>
          </div>
          <div role="grid" aria-label="Havi naptár" className="grid grid-cols-7 gap-1">
            {['H', 'K', 'Sze', 'Cs', 'P', 'Szo', 'V'].map((w) => <div key={w} role="columnheader" className="text-center text-xs font-semibold text-muted">{w}</div>)}
            {cal.map((d) => {
              const label = d.statuses.filter((s) => s !== 'none').map((s) => STATUS[s].label).join(', ');
              return (
                <button key={d.date} type="button" role="gridcell" aria-selected={day === d.date} aria-label={`${d.date}${label ? `: ${label}` : ''}`} onClick={() => setDay(d.date)}
                  className={cn('flex h-12 flex-col items-center justify-center gap-1 rounded-[var(--radius-control)] border text-sm tabular-nums', d.inMonth ? 'text-text' : 'text-muted/50', day === d.date ? 'border-accent-ink' : 'border-transparent', d.date === today && 'font-bold')}>
                  {Number(d.date.slice(8))}
                  <span className="flex gap-0.5">{d.statuses.filter((s) => s !== 'none').map((s, i) => <span key={i} aria-hidden className={cn('size-2 rounded-full', STATUS[s].cls)} />)}</span>
                </button>
              );
            })}
          </div>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label="Jelmagyarázat">
            {(['completed', 'partial', 'spontaneous', 'skipped', 'planned'] as const).map((s) => <li key={s} className="flex items-center gap-1.5"><span aria-hidden className={cn('size-2.5 rounded-full', STATUS[s].cls)} />{STATUS[s].label}</li>)}
          </ul>
          {selected ? (
            <div className="rounded-[var(--radius-control)] border border-line p-3 text-sm" aria-live="polite">
              <p className="font-semibold">{selected.date}</p>
              {selected.sessions.length === 0 ? <p className="text-muted">{selected.statuses.includes('skipped') ? 'Kihagyott tervezett nap.' : selected.statuses.includes('planned') ? 'Tervezett edzésnap.' : 'Nincs edzés.'}</p> : null}
              {selected.sessions.map((s) => {
                const t = sessionTimes(s);
                return (
                  <Link key={s.id} to={`/edzes/${s.id}`} className="mt-1 block">
                    <span className="font-semibold underline-offset-2 hover:underline">{s.title}</span>
                    <span className="block text-muted">
                      {t.durationSeconds !== null ? `Idő ${formatDuration(t.durationSeconds)}` : 'Idő ismeretlen'} · mért pihenő {formatDuration(t.restSeconds)}
                      {t.workSeconds !== null ? ` · munka ${formatDuration(t.workSeconds)}` : ' · munkaidő: részben ismeretlen pihenő miatt nem számolható'}
                      {s.timeLimitMinutes !== null ? ` · időkeret ${s.timeLimitMinutes} perc${t.durationSeconds !== null && t.durationSeconds > s.timeLimitMinutes * 60 ? ' (túllépve)' : ''}` : ''}
                    </span>
                  </Link>
                );
              })}
            </div>
          ) : null}
        </PanelBody>
      </Panel>
      <p className="text-xs text-muted">A tervteljesítés a lezárt tervezett napokból számol (teljesített / teljesített + kihagyott); a spontán edzés külön szerepel, a kihagyás nem teljesítés.</p>
    </Page>
  );
}
