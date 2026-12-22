import { e1rm } from '@/engine/strength';
import { bodyweightOn, countsVolume, workSets, type Dataset } from './dataset';

// Exercise graphs (ILP-07-02, spec 5.7–13). One point per session that has completed work sets of the
// exercise, on its real date. A value that cannot be measured is null — never plotted as zero.

export type Metric = 'maxLoad' | 'avgLoad' | 'sets' | 'reps' | 'volume' | 'avgRir' | 'avgRest' | 'e1rm' | 'relative';

export const METRICS: Record<Metric, { label: string; unit: string; estimate?: boolean }> = {
  maxLoad: { label: 'Legnagyobb súly', unit: 'kg' },
  avgLoad: { label: 'Átlagsúly', unit: 'kg' },
  sets: { label: 'Munkasorozatok', unit: 'db' },
  reps: { label: 'Ismétlések', unit: 'db' },
  volume: { label: 'Volumen', unit: 'kg' },
  avgRir: { label: 'Átlagos RIR', unit: '' },
  avgRest: { label: 'Átlagos pihenő', unit: 's' },
  e1rm: { label: 'Becsült 1RM', unit: 'kg', estimate: true },
  relative: { label: 'Relatív erő (becsült 1RM / testsúly)', unit: '×', estimate: true },
};

export interface Point {
  date: string;
  sessionId: string;
  value: number | null;
}

const round = (v: number, d = 2) => Math.round(v * 10 ** d) / 10 ** d;
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function exerciseSeries(ds: Dataset, exerciseRef: string, metric: Metric, range?: { start: string; end: string }): Point[] {
  const out: Point[] = [];
  // One point per calendar date: two sessions on the same day are merged, so the x axis stays a true time axis.
  const byDate = new Map<string, { sessionId: string; exs: typeof ds.sessions[number]['exercises'] }>();
  for (const s of ds.sessions) {
    if (range && (s.date < range.start || s.date > range.end)) continue;
    const exs = s.exercises.filter((e) => e.exerciseRef === exerciseRef);
    if (!exs.length) continue;
    const cur = byDate.get(s.date);
    byDate.set(s.date, cur ? { sessionId: cur.sessionId, exs: [...cur.exs, ...exs] } : { sessionId: s.id, exs });
  }
  for (const [date, { sessionId, exs }] of byDate) {
    const s = { date, id: sessionId };
    const all = exs.flatMap((e) => workSets(e));
    if (!all.length) continue;
    // A failed set is a real set, but not a valid 1RM estimate.
    const sets = metric === 'e1rm' || metric === 'relative' ? all.filter((x) => !x.failed) : all;
    const mode = exs[0]?.loadMode ?? 'external';
    const loads = sets.map((x) => x.loadKg).filter((x): x is number => x !== null);
    let value: number | null = null;
    switch (metric) {
      case 'maxLoad': value = loads.length ? Math.max(...loads) : null; break;
      case 'avgLoad': value = loads.length ? round(mean(loads) ?? 0) : null; break;
      case 'sets': value = sets.length; break;
      case 'reps': value = sets.reduce((n, x) => n + (x.reps ?? 0), 0); break;
      case 'volume': value = countsVolume(mode) ? round(sets.reduce((n, x) => n + (x.loadKg ?? 0) * (x.reps ?? 0), 1)) : null; break;
      case 'avgRir': { const r = sets.map((x) => x.rir).filter((x): x is number => x !== null); value = r.length ? round(mean(r) ?? 0, 1) : null; break; }
      case 'avgRest': { const r = sets.map((x) => x.restSeconds).filter((x): x is number => x !== null); value = r.length ? Math.round(mean(r) ?? 0) : null; break; }
      case 'e1rm':
      case 'relative': {
        if (mode !== 'external') { value = null; break; }
        const best = Math.max(0, ...sets.map((x) => (x.loadKg && x.reps ? (e1rm(x.loadKg, x.reps) ?? 0) : 0)));
        if (!best) { value = null; break; }
        if (metric === 'e1rm') value = round(best, 1);
        else { const bw = bodyweightOn(ds.weights, s.date); value = bw ? round(best / bw) : null; }
        break;
      }
    }
    out.push({ date: s.date, sessionId: s.id, value });
  }
  return out;
}

/**
 * Optional smoothed trend: centred 3-point moving average over measured points only. Returns [] when
 * there are fewer than 3 measured points — no artificial trend from too little data.
 */
export function smoothed(points: readonly Point[]): Point[] {
  const known = points.filter((p): p is Point & { value: number } => p.value !== null);
  if (known.length < 3) return [];
  return known.map((p, i) => {
    const w = known.slice(Math.max(0, i - 1), Math.min(known.length, i + 2)).map((x) => x.value);
    return { ...p, value: round(w.reduce((a, b) => a + b, 0) / w.length) };
  });
}

/** % change relative to the first measured point (for comparing exercises of different scale). */
export function asPercentOfFirst(points: readonly Point[]): Point[] {
  const base = points.find((p) => p.value !== null)?.value ?? null;
  return points.map((p) => ({ ...p, value: base && p.value !== null ? round(((p.value - base) / base) * 100, 1) : null }));
}

/** Exercises that have logged work, most recent first (variants are separate exercise ids). */
export function loggedExercises(ds: Dataset): { exerciseRef: string; nameHu: string; sessions: number; last: string; variantGroup: string | null }[] {
  const by = new Map<string, { exerciseRef: string; nameHu: string; sessions: number; last: string; variantGroup: string | null }>();
  for (const s of ds.sessions) for (const e of s.exercises) {
    if (!workSets(e).length) continue;
    const cur = by.get(e.exerciseRef) ?? { exerciseRef: e.exerciseRef, nameHu: e.nameHu, sessions: 0, last: s.date, variantGroup: e.entry?.variantGroup ?? null };
    by.set(e.exerciseRef, { ...cur, sessions: cur.sessions + 1, last: s.date > cur.last ? s.date : cur.last });
  }
  return [...by.values()].sort((a, b) => b.last.localeCompare(a.last) || a.nameHu.localeCompare(b.nameHu, 'hu'));
}
