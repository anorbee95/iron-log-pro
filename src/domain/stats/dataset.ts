import type { MesocyclesRow, ScheduledOccurrencesRow, SessionExercisesRow, SessionSetsRow, SessionsRow, WeightEntriesRow } from '@/data/schema/types.gen';
import type { CatalogExercise, LoadMode } from '@/domain/exercise/taxonomy';
import { enteredLoad } from '@/domain/workout/build';

/**
 * Normalised, read-only view of finished workouts for statistics (ILP-07). Everything is derived from
 * the stored rows on every render, so a same-day correction recomputes every figure and record.
 */
export interface StatSet {
  id: string;
  index: number;
  setType: 'work' | 'warmup';
  done: boolean;
  failed: boolean;
  /** Entered load for the exercise's load mode (external / added / assist); null for bodyweight. */
  loadKg: number | null;
  reps: number | null;
  rir: number | null;
  rirLowerBound: boolean;
  restSeconds: number | null;
}

export interface StatExercise {
  id: string;
  exerciseRef: string;
  nameHu: string;
  loadMode: LoadMode;
  entry: CatalogExercise | undefined;
  sets: StatSet[];
}

export interface StatSession {
  id: string;
  date: string;
  title: string;
  state: SessionsRow['state'];
  spontaneous: boolean;
  startedAt: string;
  durationSeconds: number | null;
  timeLimitMinutes: number | null;
  planVersionId: string | null;
  exercises: StatExercise[];
}

export interface Dataset {
  sessions: StatSession[];
  occurrences: ScheduledOccurrencesRow[];
  weights: WeightEntriesRow[];
  cycles: MesocyclesRow[];
}

const live = <T extends { deleted_at: string | null }>(rows: readonly T[]) => rows.filter((r) => r.deleted_at === null);

export function buildDataset(rows: {
  sessions: readonly SessionsRow[];
  exercises: readonly SessionExercisesRow[];
  sets: readonly SessionSetsRow[];
  occurrences: readonly ScheduledOccurrencesRow[];
  weights: readonly WeightEntriesRow[];
  cycles: readonly MesocyclesRow[];
  lookup: (ref: string) => CatalogExercise | undefined;
}): Dataset {
  const setsBy = new Map<string, SessionSetsRow[]>();
  for (const s of live(rows.sets)) setsBy.set(s.session_exercise_id, [...(setsBy.get(s.session_exercise_id) ?? []), s]);
  const exBy = new Map<string, SessionExercisesRow[]>();
  for (const e of live(rows.exercises)) exBy.set(e.session_id, [...(exBy.get(e.session_id) ?? []), e]);
  const sessions = live(rows.sessions).map((s): StatSession => {
    const snap = (s.snapshot ?? {}) as { title?: string; day?: { timeLimitMinutes?: number | null } | null };
    return {
      id: s.id, date: s.local_date, title: snap.title ?? 'Edzés', state: s.state, spontaneous: s.state === 'spontaneous', startedAt: s.started_at,
      durationSeconds: s.finished_at ? Math.max(0, Math.round((Date.parse(s.finished_at) - Date.parse(s.started_at)) / 1000) - s.paused_seconds) : null,
      timeLimitMinutes: snap.day?.timeLimitMinutes ?? null, planVersionId: s.plan_version_id,
      exercises: (exBy.get(s.id) ?? []).sort((a, b) => a.ordinal - b.ordinal).map((e) => {
        const es = (e.snapshot ?? {}) as { nameHu?: string; loadMode?: LoadMode };
        const entry = rows.lookup(e.exercise_ref);
        const mode = es.loadMode ?? entry?.loadMode ?? 'external';
        return {
          id: e.id, exerciseRef: e.exercise_ref, nameHu: es.nameHu ?? entry?.nameHu ?? e.exercise_ref, loadMode: mode, entry,
          sets: (setsBy.get(e.id) ?? []).sort((a, b) => a.set_index - b.set_index).map((x) => ({
            id: x.id, index: x.set_index, setType: x.set_type, done: x.status === 'done', failed: x.failed,
            loadKg: enteredLoad({ loadKg: x.load_kg, addedKg: x.added_kg, assistKg: x.assist_kg }, mode), reps: x.reps,
            rir: x.rir === null ? null : x.rir === '5+' ? 5 : Number(x.rir), rirLowerBound: x.rir === '5+', restSeconds: x.rest_seconds,
          })),
        };
      }),
    };
  }).sort((a, b) => a.date.localeCompare(b.date) || a.startedAt.localeCompare(b.startedAt));
  return { sessions, occurrences: live(rows.occurrences), weights: live(rows.weights).sort((a, b) => a.local_date.localeCompare(b.local_date)), cycles: live(rows.cycles) };
}

/** Completed work sets: the only sets that count as training volume and records (warmups excluded). */
export const workSets = (e: StatExercise) => e.sets.filter((s) => s.setType === 'work' && s.done);

/** Volume counts for external load and added load (dumbbells per implement); bodyweight/assisted excluded. */
export const countsVolume = (mode: LoadMode) => mode === 'external' || mode === 'bodyweight_added';

/** Bodyweight on a date: the latest entry on or before it; null when there is none (never guessed). */
export function bodyweightOn(weights: readonly WeightEntriesRow[], date: string): number | null {
  let kg: number | null = null;
  for (const w of weights) if (w.local_date <= date) kg = w.kg; else break;
  return kg;
}
