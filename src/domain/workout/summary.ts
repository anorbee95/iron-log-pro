import type { SessionExercisesRow, SessionSetsRow, SessionsRow } from '@/data/schema/types.gen';
import type { LoadMode } from '@/domain/exercise/taxonomy';
import type { MethodConfig } from '@/engine/method';
import { doubleProgression } from '@/engine/progression';
import { e1rm } from '@/engine/strength';
import type { LoggedSet } from '@/engine/types';
import { enteredLoad } from './build';

export interface ExerciseSummary {
  sessionExerciseId: string;
  exerciseRef: string;
  nameHu: string;
  status: SessionExercisesRow['status'];
  doneWorkSets: number;
  plannedWorkSets: number;
  /** Best completed work set: entered load and reps. */
  best: { loadKg: number | null; reps: number } | null;
  previousBest: { loadKg: number | null; reps: number; date: string } | null;
  records: ('weight' | 'e1rm' | 'reps')[];
  next: { kind: string; loadKg: number | null; reasonHu: string } | null;
}

export interface SessionSummary {
  durationSeconds: number | null;
  workSets: number;
  missingWorkSets: number;
  reps: number;
  /** Σ entered load × reps of completed work sets (dumbbells per implement; bodyweight-only excluded). */
  volumeKg: number;
  restKnownSeconds: number;
  restKnownCount: number;
  restUnknownCount: number;
  exercises: ExerciseSummary[];
}

type Snap = { nameHu?: string; loadMode?: LoadMode; planned?: { workSets?: number; repMax?: number | null; targetRir?: LoggedSet['targetRir'] } };

const bestOf = (sets: readonly { loadKg: number | null; reps: number }[]) =>
  sets.reduce<{ loadKg: number | null; reps: number } | null>((b, s) => (!b || (s.loadKg ?? 0) > (b.loadKg ?? 0) || ((s.loadKg ?? 0) === (b.loadKg ?? 0) && s.reps > b.reps) ? s : b), null);

/**
 * Post-workout summary (ILP-06-08) from the stored rows, so a same-day correction recomputes it.
 * A record needs earlier history of the same exercise: a first session is never a "record" (spec 5.17).
 */
export function summarizeSession(input: {
  session: SessionsRow;
  exercises: readonly SessionExercisesRow[];
  sets: readonly SessionSetsRow[];
  history: ReadonlyMap<string, readonly LoggedSet[]>;
  method: MethodConfig;
  achievableFor: (ref: string) => number[];
}): SessionSummary {
  const { session } = input;
  const mine = input.exercises.filter((e) => e.session_id === session.id && e.deleted_at === null).sort((a, b) => a.ordinal - b.ordinal);
  const setsOf = (id: string) => input.sets.filter((s) => s.session_exercise_id === id && s.deleted_at === null).sort((a, b) => a.set_index - b.set_index);
  let workSets = 0, missing = 0, reps = 0, volume = 0, restKnown = 0, restKnownCount = 0, restUnknown = 0;
  const exercises: ExerciseSummary[] = mine.map((e) => {
    const snap = (e.snapshot ?? {}) as Snap;
    const mode: LoadMode = snap.loadMode ?? 'external';
    const sets = setsOf(e.id);
    const done = sets.filter((s) => s.set_type === 'work' && s.status === 'done');
    const planned = Math.max(snap.planned?.workSets ?? 0, sets.filter((s) => s.set_type === 'work').length);
    workSets += done.length;
    missing += Math.max(0, planned - done.length);
    const actual = done.map((s) => ({ loadKg: enteredLoad({ loadKg: s.load_kg, addedKg: s.added_kg, assistKg: s.assist_kg }, mode), reps: s.reps ?? 0 }));
    for (const a of actual) { reps += a.reps; if (mode !== 'bodyweight' && mode !== 'bodyweight_assisted') volume += (a.loadKg ?? 0) * a.reps; }

    const earlier = (input.history.get(e.exercise_ref) ?? []).filter((s) => s.sessionId !== session.id && s.date <= session.local_date && s.setType === 'work' && s.status === 'done');
    const prevDate = earlier.reduce<string | null>((m, s) => (m === null || s.date > m ? s.date : m), null);
    const prevBestRaw = prevDate ? bestOf(earlier.filter((s) => s.date === prevDate).map((s) => ({ loadKg: enteredLoad(s, mode), reps: s.reps ?? 0 }))) : null;
    const best = bestOf(actual);
    const records: ExerciseSummary['records'] = [];
    if (best && earlier.length > 0 && mode !== 'bodyweight_assisted') {
      const allLoads = earlier.map((s) => enteredLoad(s, mode) ?? 0);
      const maxPrev = Math.max(...allLoads);
      if ((best.loadKg ?? 0) > maxPrev) records.push('weight');
      const e1 = (s: { loadKg: number | null; reps: number }) => (s.loadKg ? e1rm(s.loadKg, s.reps) : null);
      const prevE1 = Math.max(0, ...earlier.map((s) => e1({ loadKg: enteredLoad(s, mode), reps: s.reps ?? 0 }) ?? 0));
      const curE1 = Math.max(0, ...actual.map((a) => e1(a) ?? 0));
      if (curE1 > 0 && prevE1 > 0 && curE1 > prevE1 && !records.includes('weight')) records.push('e1rm');
      if (mode === 'bodyweight' && Math.max(...actual.map((a) => a.reps)) > Math.max(...earlier.map((s) => s.reps ?? 0))) records.push('reps');
    }
    let next: ExerciseSummary['next'] = null;
    if (e.status !== 'skipped' && (mode === 'external' || mode === 'bodyweight_added')) {
      const rec = doubleProgression({ exerciseRef: e.exercise_ref, history: input.history.get(e.exercise_ref) ?? [], prescribedSets: snap.planned?.workSets ?? done.length, repMax: snap.planned?.repMax ?? 12, targetRir: snap.planned?.targetRir ?? null, incrementKg: input.method.incrementKg, achievable: input.achievableFor(e.exercise_ref), method: input.method });
      next = { kind: rec.kind, loadKg: rec.after.loadKg, reasonHu: rec.reasonHu };
    }
    return {
      sessionExerciseId: e.id, exerciseRef: e.exercise_ref, nameHu: snap.nameHu ?? e.exercise_ref, status: e.status, doneWorkSets: done.length, plannedWorkSets: planned,
      best, previousBest: prevBestRaw && prevDate ? { ...prevBestRaw, date: prevDate } : null, records, next,
    };
  });
  // Rest after every completed set except the workout's last one; unknown rests are counted, never zero.
  const ids = new Set(mine.map((e) => e.id));
  const completed = input.sets.filter((s) => ids.has(s.session_exercise_id) && s.deleted_at === null && s.status === 'done').sort((a, b) => (a.completed_at ?? '').localeCompare(b.completed_at ?? ''));
  completed.forEach((s, i) => {
    if (s.rest_seconds !== null) { restKnown += s.rest_seconds; restKnownCount++; } else if (i < completed.length - 1) restUnknown++;
  });
  const duration = session.finished_at ? Math.max(0, Math.round((Date.parse(session.finished_at) - Date.parse(session.started_at)) / 1000) - session.paused_seconds) : null;
  return { durationSeconds: duration, workSets, missingWorkSets: missing, reps, volumeKg: Math.round(volume * 10) / 10, restKnownSeconds: restKnown, restKnownCount, restUnknownCount: restUnknown, exercises };
}
