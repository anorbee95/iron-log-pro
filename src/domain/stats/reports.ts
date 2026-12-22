import type { MethodConfig } from '@/engine/method';
import { fatigueSignal, performanceTrend, type TrendResult } from '@/engine/progression';
import type { LoggedSet } from '@/engine/types';
import { formatDuration, formatKg, formatNumber } from '@/lib/format';
import type { Dataset } from './dataset';
import { periodMetrics, sessionsIn, type Period, type PeriodMetrics } from './metrics';
import type { MuscleRow } from './muscles';
import { RECORD_LABELS, type RecordEvent } from './records';

// Weekly / cycle / yearly reports (ILP-07-05, spec 5.25–29, 5.34): plain text, no composite score.

const pct = (v: number | null) => (v === null ? 'nincs tervezett nap' : `${v} %`);
const rir = (m: PeriodMetrics) => (m.avgRir === null ? 'nincs rögzítve' : `${formatNumber(m.avgRir, 1)} (${m.rirSamples} sorozat)`);

export function metricsLines(m: PeriodMetrics): string[] {
  return [
    `Edzések: ${m.plannedWorkouts} tervezett${m.partialWorkouts ? ` (ebből ${m.partialWorkouts} részleges)` : ''}, ${m.spontaneousWorkouts} spontán`,
    `Edzésidő: ${formatDuration(m.durationSeconds)}`,
    `Munkasorozat: ${m.workSets}, ismétlés: ${m.reps}, volumen: ${formatKg(m.volumeKg)}`,
    `Átlagos RIR: ${rir(m)}`,
    `Átlagos pihenő: ${m.avgRestSeconds === null ? 'nincs mérve' : formatDuration(m.avgRestSeconds)}${m.restUnknown ? ` (${m.restUnknown} ismeretlen)` : ''}`,
    `Tervteljesítés: ${pct(m.completionPct)} (${m.completedDays} teljesített, ${m.skippedDays} kihagyott nap)`,
    `Időkeret-túllépés: ${m.overTimeLimit} edzés`,
  ];
}

export function weeklyReport(ds: Dataset, p: Period, today: string, records: readonly RecordEvent[], muscles: readonly MuscleRow[]): { short: string; detailed: string } {
  const m = periodMetrics(ds, p, today);
  const recs = records.filter((r) => r.scope === 'all' && r.date >= p.start && r.date <= p.end);
  const short = m.plannedWorkouts + m.spontaneousWorkouts === 0
    ? `${p.label}: nem volt rögzített edzés.`
    : `${p.label}: ${m.plannedWorkouts + m.spontaneousWorkouts} edzés (${m.spontaneousWorkouts} spontán), ${m.workSets} munkasorozat, ${formatKg(m.volumeKg)} volumen, tervteljesítés: ${pct(m.completionPct)}, ${recs.length} rekord.`;
  const lines = [`Heti jelentés – ${p.label}`, '', ...metricsLines(m), ''];
  if (recs.length) lines.push('Rekordok:', ...recs.map((r) => `- ${r.nameHu}: ${RECORD_LABELS[r.type]} ${formatNumber(r.value)}${r.loadKg ? ` (${formatKg(r.loadKg)})` : ''}, előző: ${formatNumber(r.previous)}`), '');
  const hit = muscles.filter((x) => x.directPerWeek > 0 || x.indirectPerWeek > 0);
  if (hit.length) lines.push('Izomcsoportok (közvetlen sorozat; becsült közvetett külön):', ...hit.map((x) => `- ${x.label}: ${formatNumber(x.directPerWeek, 1)}${x.target ? ` (cél ${x.target.min ?? '–'}–${x.target.max ?? '–'})` : ''}; közvetett kb. ${formatNumber(x.indirectPerWeek, 1)}`), '');
  lines.push('Edzések:', ...sessionsIn(ds, p).map((s) => `- ${s.date} ${s.title} (${s.spontaneous ? 'spontán' : s.state === 'partial' ? 'részleges' : 'teljes'})${s.durationSeconds !== null ? `, ${formatDuration(s.durationSeconds)}` : ''}`));
  return { short, detailed: lines.join('\n') };
}

export interface CycleReport {
  text: string;
  trends: { exerciseRef: string; nameHu: string; trend: TrendResult }[];
  stagnating: string[];
  fatigue: { level: 'none' | 'possible'; reasonHu: string };
}

/** Cycle report: performance trend, volume and RIR per week, stagnation and the one general fatigue signal. */
export function cycleReport(ds: Dataset, p: Period, today: string, history: ReadonlyMap<string, readonly LoggedSet[]>, method: MethodConfig, names: (ref: string) => string, fatigueRatings: readonly (number | null)[]): CycleReport {
  const m = periodMetrics(ds, p, today);
  const refs = new Set(sessionsIn(ds, p).flatMap((s) => s.exercises.map((e) => e.exerciseRef)));
  const trends = [...refs].map((ref) => ({ exerciseRef: ref, nameHu: names(ref), trend: performanceTrend((history.get(ref) ?? []).filter((x) => x.date >= p.start && x.date <= p.end), method) }));
  const stagnating = trends.filter((t) => t.trend.status === 'stable').map((t) => t.nameHu);
  const fatigue = fatigueSignal(trends.map((t) => t.trend), fatigueRatings);
  const weekly: string[] = [];
  for (let i = 0, ws = p.start; ws <= p.end; i++, ws = addWeek(ws)) {
    const we = addWeek(ws, 6);
    const wm = periodMetrics(ds, { start: ws, end: we < p.end ? we : p.end }, today);
    weekly.push(`- ${i + 1}. hét: ${wm.workSets} munkasorozat, ${formatKg(wm.volumeKg)}, átlagos RIR ${wm.avgRir === null ? 'nincs rögzítve' : formatNumber(wm.avgRir, 1)}`);
  }
  const TREND = { none: 'kevés adat', preliminary: 'előzetes', improving: 'javuló', stable: 'stagnáló', declining: 'csökkenő' } as const;
  const lines = [
    `Ciklusjelentés – ${p.label}`, '', ...metricsLines(m), '', 'Hetek:', ...weekly, '', 'Gyakorlatok teljesítménye (becsült 1RM alapján):',
    ...trends.map((t) => `- ${t.nameHu}: ${TREND[t.trend.status]} – ${t.trend.reasonHu}`), '',
    `Stagnálás: ${stagnating.length ? stagnating.join(', ') : 'nincs kimutatható'}`,
    `Fáradásjelzés: ${fatigue.reasonHu}`,
  ];
  return { text: lines.join('\n'), trends, stagnating, fatigue };
}

function addWeek(s: string, days = 7): string {
  const [y, mo, d] = s.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, mo - 1, d + days)).toISOString().slice(0, 10);
}

/** Yearly summary: totals, workouts per month and the year's records; no score. */
export function yearlyReport(ds: Dataset, p: Period, today: string, records: readonly RecordEvent[]): string {
  const m = periodMetrics(ds, p, today);
  const months = Array.from({ length: 12 }, (_, i) => {
    const mm = String(i + 1).padStart(2, '0');
    return sessionsIn(ds, { start: `${p.start.slice(0, 4)}-${mm}-01`, end: `${p.start.slice(0, 4)}-${mm}-31` }).length;
  });
  const recs = records.filter((r) => r.scope === 'year' && r.scopeKey === p.start.slice(0, 4));
  return [
    `Éves összesítő – ${p.label}`, '', ...metricsLines(m), '',
    `Edzések havonta: ${months.map((n, i) => `${i + 1}.: ${n}`).join(', ')}`,
    `Éves rekordok: ${recs.length}`,
    ...recs.slice(-20).map((r) => `- ${r.date} ${r.nameHu}: ${RECORD_LABELS[r.type]} ${formatNumber(r.value)}`),
  ].join('\n');
}

/** Two-period comparison text; differing method settings are stated, not hidden (spec 5.29). */
export function compareText(a: { label: string; m: PeriodMetrics; method?: string | null }, b: { label: string; m: PeriodMetrics; method?: string | null }): string {
  const row = (name: string, x: number | null, y: number | null, f: (v: number) => string) => `${name}: ${x === null ? '–' : f(x)} → ${y === null ? '–' : f(y)}`;
  const lines = [
    `Összevetés: ${a.label} → ${b.label}`,
    row('Edzések', a.m.plannedWorkouts + a.m.spontaneousWorkouts, b.m.plannedWorkouts + b.m.spontaneousWorkouts, String),
    row('Munkasorozat', a.m.workSets, b.m.workSets, String),
    row('Volumen', a.m.volumeKg, b.m.volumeKg, formatKg),
    row('Átlagos RIR', a.m.avgRir, b.m.avgRir, (v) => formatNumber(v, 1)),
    row('Tervteljesítés (%)', a.m.completionPct, b.m.completionPct, String),
  ];
  if (a.method && b.method && a.method !== b.method) lines.push(`Figyelem: eltérő cél/módszertan – ${a.method} vs. ${b.method}; a számok nem közvetlenül összevethetők.`);
  return lines.join('\n');
}
