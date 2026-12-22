import type { SessionExercisesRow, SessionSetsRow, SessionsRow } from '@/data/schema/types.gen';
import type { Rir } from '@/domain/program/types';
import type { LoggedSet } from '@/engine/types';

/** Adapts stored workout rows to the engine's LoggedSet view; planned targets come from the set snapshot. */
export function toLoggedSets(sessions: readonly SessionsRow[], exercises: readonly SessionExercisesRow[], sets: readonly SessionSetsRow[], deloadSessionIds: ReadonlySet<string> = new Set()): Map<string, LoggedSet[]> {
  const sById = new Map(sessions.filter((s) => s.deleted_at === null).map((s) => [s.id, s]));
  const eById = new Map(exercises.filter((e) => e.deleted_at === null).map((e) => [e.id, e]));
  const out = new Map<string, LoggedSet[]>();
  for (const st of sets) {
    if (st.deleted_at !== null) continue;
    const ex = eById.get(st.session_exercise_id);
    const se = ex ? sById.get(ex.session_id) : undefined;
    if (!ex || !se) continue;
    const planned = (st.planned ?? {}) as { repMin?: number; repMax?: number; targetRir?: Rir | null };
    const row: LoggedSet = {
      sessionId: se.id, date: se.local_date, exerciseRef: ex.exercise_ref, setType: st.set_type, status: st.status,
      loadKg: st.load_kg, addedKg: st.added_kg, assistKg: st.assist_kg, reps: st.reps, rir: st.rir, failed: st.failed,
      targetRepMin: planned.repMin ?? 0, targetRepMax: planned.repMax ?? 0, targetRir: planned.targetRir ?? null, deload: deloadSessionIds.has(se.id),
    };
    out.set(ex.exercise_ref, [...(out.get(ex.exercise_ref) ?? []), row]);
  }
  return out;
}
