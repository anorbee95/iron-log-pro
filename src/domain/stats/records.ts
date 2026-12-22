import { e1rm } from '@/engine/strength';
import { countsVolume, workSets, type Dataset, type StatExercise } from './dataset';

// Record engine (ILP-07-03, spec 5.14–17). Records are always DERIVED from the stored sets, so a
// same-day correction recomputes them. Only completed, non-failed work sets count (warmups, skipped
// and failed sets are excluded). The first value in a scope is a baseline, never a "record".

export type RecordType = 'weight' | 'reps' | 'repsAtLoad' | 'e1rm' | 'volume';
export type RecordScope = 'all' | 'year' | 'cycle';

export const RECORD_LABELS: Record<RecordType, string> = {
  weight: 'Súlyrekord', reps: 'Ismétlésrekord', repsAtLoad: 'Ismétlésrekord adott súllyal', e1rm: 'Becsült 1RM rekord', volume: 'Volumenrekord',
};

export interface RecordEvent {
  scope: RecordScope;
  scopeKey: string;
  date: string;
  sessionId: string;
  exerciseRef: string;
  nameHu: string;
  type: RecordType;
  value: number;
  previous: number;
  /** For repsAtLoad: the load the reps were done with. */
  loadKg: number | null;
}

interface Candidate { type: RecordType; key: string; value: number; loadKg: number | null }

function candidates(e: StatExercise): Candidate[] {
  const sets = workSets(e).filter((s) => !s.failed && (s.reps ?? 0) > 0);
  if (!sets.length) return [];
  const out: Candidate[] = [];
  const loaded = e.loadMode === 'external' || e.loadMode === 'bodyweight_added';
  const loads = sets.map((s) => s.loadKg).filter((x): x is number => x !== null && x > 0);
  if (loaded && loads.length) out.push({ type: 'weight', key: 'weight', value: Math.max(...loads), loadKg: null });
  out.push({ type: 'reps', key: 'reps', value: Math.max(...sets.map((s) => s.reps ?? 0)), loadKg: null });
  if (loaded) {
    const perLoad = new Map<number, number>();
    for (const s of sets) if (s.loadKg) perLoad.set(s.loadKg, Math.max(perLoad.get(s.loadKg) ?? 0, s.reps ?? 0));
    for (const [kg, reps] of perLoad) out.push({ type: 'repsAtLoad', key: `repsAtLoad:${kg}`, value: reps, loadKg: kg });
  }
  if (e.loadMode === 'external') {
    const best = Math.max(0, ...sets.map((s) => (s.loadKg && s.reps ? (e1rm(s.loadKg, s.reps) ?? 0) : 0)));
    if (best > 0) out.push({ type: 'e1rm', key: 'e1rm', value: Math.round(best * 10) / 10, loadKg: null });
  }
  if (countsVolume(e.loadMode)) {
    const v = sets.reduce((n, s) => n + (s.loadKg ?? 0) * (s.reps ?? 0), 0);
    if (v > 0) out.push({ type: 'volume', key: 'volume', value: Math.round(v * 10) / 10, loadKg: null });
  }
  return out;
}

export function recordEvents(ds: Dataset): RecordEvent[] {
  const cycles = ds.cycles.filter((c) => c.started_on).map((c) => ({ id: c.id, start: c.started_on as string, end: c.ended_on ?? '9999-12-31' }));
  const best = new Map<string, number>();
  const events: RecordEvent[] = [];
  for (const s of ds.sessions) {
    const scopes: [RecordScope, string][] = [['all', 'all'], ['year', s.date.slice(0, 4)]];
    const cyc = cycles.find((c) => s.date >= c.start && s.date <= c.end);
    if (cyc) scopes.push(['cycle', cyc.id]);
    // Several entries of the same exercise in one session (rare) are merged per session.
    const byRef = new Map<string, StatExercise>();
    for (const e of s.exercises) { const cur = byRef.get(e.exerciseRef); byRef.set(e.exerciseRef, cur ? { ...cur, sets: [...cur.sets, ...e.sets] } : e); }
    for (const e of byRef.values()) {
      for (const c of candidates(e)) {
        for (const [scope, scopeKey] of scopes) {
          const k = `${scope}|${scopeKey}|${e.exerciseRef}|${c.key}`;
          const prev = best.get(k);
          if (prev === undefined || c.value > prev) best.set(k, c.value);
          if (prev !== undefined && c.value > prev) events.push({ scope, scopeKey, date: s.date, sessionId: s.id, exerciseRef: e.exerciseRef, nameHu: e.nameHu, type: c.type, value: c.value, previous: prev, loadKg: c.loadKg });
        }
      }
    }
  }
  return events;
}

export interface ExerciseBests {
  exerciseRef: string;
  nameHu: string;
  bests: Partial<Record<Exclude<RecordType, 'repsAtLoad'>, { value: number; date: string }>>;
  repsAtLoad: { loadKg: number; reps: number; date: string }[];
}

/** All-time bests per exercise (the collection view); the first session counts as a best, not as a record event. */
export function allTimeBests(ds: Dataset): ExerciseBests[] {
  const by = new Map<string, ExerciseBests>();
  for (const s of ds.sessions) for (const e of s.exercises) {
    const cur = by.get(e.exerciseRef) ?? { exerciseRef: e.exerciseRef, nameHu: e.nameHu, bests: {}, repsAtLoad: [] };
    for (const c of candidates(e)) {
      if (c.type === 'repsAtLoad') {
        const i = cur.repsAtLoad.findIndex((r) => r.loadKg === c.loadKg);
        if (i < 0) cur.repsAtLoad.push({ loadKg: c.loadKg ?? 0, reps: c.value, date: s.date });
        else if (c.value > (cur.repsAtLoad[i]?.reps ?? 0)) cur.repsAtLoad[i] = { loadKg: c.loadKg ?? 0, reps: c.value, date: s.date };
      } else if (!cur.bests[c.type] || c.value > (cur.bests[c.type]?.value ?? 0)) cur.bests[c.type] = { value: c.value, date: s.date };
    }
    if (Object.keys(cur.bests).length || cur.repsAtLoad.length) by.set(e.exerciseRef, cur);
  }
  return [...by.values()].map((b) => ({ ...b, repsAtLoad: b.repsAtLoad.sort((x, y) => y.loadKg - x.loadKg) })).sort((a, b) => a.nameHu.localeCompare(b.nameHu, 'hu'));
}
