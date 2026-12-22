import type { MesocyclesRow } from '@/data/schema/types.gen';
import { countsVolume, workSets, type Dataset, type StatSession } from './dataset';

// ---------------------------------------------------------------- periods (ILP-07-01)

export type PeriodKind = 'week' | 'month' | 'year' | 'cycle';
export interface Period {
  kind: PeriodKind;
  /** Inclusive local dates (YYYY-MM-DD). */
  start: string;
  end: string;
  label: string;
}

const MONTHS_HU = ['január', 'február', 'március', 'április', 'május', 'június', 'július', 'augusztus', 'szeptember', 'október', 'november', 'december'] as const;
const d2s = (d: Date) => d.toISOString().slice(0, 10);
const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number) as [number, number, number]; return new Date(Date.UTC(y, m - 1, d)); };
export const addDays = (s: string, n: number) => { const d = parse(s); d.setUTCDate(d.getUTCDate() + n); return d2s(d); };
export const daysBetween = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 86_400_000);
export const mondayOf = (s: string) => addDays(s, -((parse(s).getUTCDay() + 6) % 7));
const fmtDay = (s: string) => `${Number(s.slice(5, 7))}. ${Number(s.slice(8, 10))}.`;

/** The period of a kind containing `date`, shifted by `offset` periods (−1 = previous). Cycle periods use `cycleOf`. */
export function periodOf(kind: Exclude<PeriodKind, 'cycle'>, date: string, offset = 0): Period {
  const d = parse(date);
  if (kind === 'week') {
    const start = addDays(mondayOf(date), offset * 7);
    const end = addDays(start, 6);
    return { kind, start, end, label: `${start.slice(0, 4)}. ${fmtDay(start)} – ${fmtDay(end)}` };
  }
  if (kind === 'month') {
    const s = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + offset, 1));
    const e = new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth() + 1, 0));
    return { kind, start: d2s(s), end: d2s(e), label: `${s.getUTCFullYear()}. ${MONTHS_HU[s.getUTCMonth()]}` };
  }
  const y = d.getUTCFullYear() + offset;
  return { kind, start: `${y}-01-01`, end: `${y}-12-31`, label: `${y}` };
}

export function cycleOf(c: MesocyclesRow, today: string, index: number): Period {
  const start = c.started_on ?? today;
  const end = c.ended_on ?? (c.status === 'active' || c.status === 'paused' ? today : addDays(start, c.length_weeks * 7 - 1));
  return { kind: 'cycle', start, end, label: `${index}. mezociklus (${fmtDay(start)} – ${fmtDay(end)})` };
}

export const inPeriod = (date: string, p: Pick<Period, 'start' | 'end'>) => date >= p.start && date <= p.end;

// ---------------------------------------------------------------- metrics

export interface PeriodMetrics {
  /** Planned workouts (complete + partial); spontaneous workouts are counted separately. */
  plannedWorkouts: number;
  partialWorkouts: number;
  spontaneousWorkouts: number;
  durationSeconds: number;
  workSets: number;
  reps: number;
  volumeKg: number;
  /** Mean of recorded RIR only; null when none was recorded. "5+" counts as 5. */
  avgRir: number | null;
  rirSamples: number;
  /** Mean of measured rests only; null when none was measured. */
  avgRestSeconds: number | null;
  restSamples: number;
  restUnknown: number;
  completedDays: number;
  skippedDays: number;
  /** completed / (completed + skipped) resolved planned days; null when no planned day was resolved. */
  completionPct: number | null;
  overTimeLimit: number;
  /** Weeks with at least one workout / weeks in the period (up to today). */
  activeWeeks: number;
  weeks: number;
}

export function sessionsIn(ds: Dataset, p: Pick<Period, 'start' | 'end'>): StatSession[] {
  return ds.sessions.filter((s) => inPeriod(s.date, p));
}

export function periodMetrics(ds: Dataset, p: Pick<Period, 'start' | 'end'>, today: string): PeriodMetrics {
  const sessions = sessionsIn(ds, p);
  let duration = 0, sets = 0, reps = 0, volume = 0, rirSum = 0, rirN = 0, restSum = 0, restN = 0, restUnknown = 0, over = 0;
  for (const s of sessions) {
    duration += s.durationSeconds ?? 0;
    if (s.timeLimitMinutes !== null && s.durationSeconds !== null && s.durationSeconds > s.timeLimitMinutes * 60) over++;
    const done = s.exercises.flatMap((e) => e.sets.filter((x) => x.done));
    done.forEach((x, i) => {
      if (x.restSeconds !== null) { restSum += x.restSeconds; restN++; } else if (i < done.length - 1) restUnknown++;
    });
    for (const e of s.exercises) {
      for (const x of workSets(e)) {
        sets++;
        reps += x.reps ?? 0;
        if (countsVolume(e.loadMode)) volume += (x.loadKg ?? 0) * (x.reps ?? 0);
        if (x.rir !== null) { rirSum += x.rir; rirN++; }
      }
    }
  }
  const occ = ds.occurrences.filter((o) => o.scheduled_date !== null && inPeriod(o.scheduled_date, p));
  const completed = occ.filter((o) => o.state === 'completed').length;
  const skipped = occ.filter((o) => o.state === 'skipped').length;
  const lastDay = p.end < today ? p.end : today;
  const weekStarts: string[] = [];
  for (let w = mondayOf(p.start); w <= lastDay; w = addDays(w, 7)) weekStarts.push(w);
  const active = weekStarts.filter((w) => sessions.some((s) => s.date >= w && s.date <= addDays(w, 6))).length;
  return {
    plannedWorkouts: sessions.filter((s) => !s.spontaneous).length,
    partialWorkouts: sessions.filter((s) => s.state === 'partial').length,
    spontaneousWorkouts: sessions.filter((s) => s.spontaneous).length,
    durationSeconds: duration, workSets: sets, reps, volumeKg: Math.round(volume * 10) / 10,
    avgRir: rirN ? Math.round((rirSum / rirN) * 10) / 10 : null, rirSamples: rirN,
    avgRestSeconds: restN ? Math.round(restSum / restN) : null, restSamples: restN, restUnknown,
    completedDays: completed, skippedDays: skipped, completionPct: completed + skipped > 0 ? Math.round((completed / (completed + skipped)) * 100) : null,
    overTimeLimit: over, activeWeeks: active, weeks: weekStarts.length,
  };
}

// ---------------------------------------------------------------- calendar

export type DayStatus = 'completed' | 'partial' | 'spontaneous' | 'skipped' | 'planned' | 'none';
export interface CalendarDay {
  date: string;
  inMonth: boolean;
  statuses: DayStatus[];
  sessions: StatSession[];
}

/**
 * Monday-first month grid. `plannedWeekdays` (ISO 1–7) marks today/future planned days of a weekday
 * plan; past days are never marked "planned" retroactively.
 */
export function monthCalendar(ds: Dataset, monthStart: string, today: string, plannedWeekdays: readonly number[] = []): CalendarDay[] {
  const m = periodOf('month', monthStart);
  const first = mondayOf(m.start);
  const days: CalendarDay[] = [];
  for (let d = first; d <= m.end || parse(d).getUTCDay() !== 1; d = addDays(d, 1)) {
    const sessions = ds.sessions.filter((s) => s.date === d);
    const statuses: DayStatus[] = sessions.map((s) => (s.spontaneous ? 'spontaneous' : s.state === 'partial' ? 'partial' : 'completed'));
    if (ds.occurrences.some((o) => o.scheduled_date === d && o.state === 'skipped')) statuses.push('skipped');
    const iso = ((parse(d).getUTCDay() + 6) % 7) + 1;
    if (!sessions.some((s) => !s.spontaneous) && d >= today && plannedWeekdays.includes(iso)) statuses.push('planned');
    days.push({ date: d, inMonth: inPeriod(d, m), statuses: statuses.length ? statuses : ['none'], sessions });
  }
  return days;
}

/** Work vs rest of one session: rest is the measured part only; work is known only if every rest was measured. */
export function sessionTimes(s: StatSession): { durationSeconds: number | null; restSeconds: number; restKnownAll: boolean; workSeconds: number | null } {
  const done = s.exercises.flatMap((e) => e.sets.filter((x) => x.done));
  const rests = done.slice(0, -1);
  const known = rests.filter((x) => x.restSeconds !== null);
  const rest = done.reduce((n, x) => n + (x.restSeconds ?? 0), 0);
  const all = known.length === rests.length;
  return { durationSeconds: s.durationSeconds, restSeconds: rest, restKnownAll: all, workSeconds: all && s.durationSeconds !== null ? Math.max(0, s.durationSeconds - rest) : null };
}
