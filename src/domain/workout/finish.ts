import type { LocalStore } from '@/data/local/store';
import type { SessionExercisesRow, SessionSetsRow, SessionsRow } from '@/data/schema/types.gen';
import type { LoadMode } from '@/domain/exercise/taxonomy';
import { toLocalDate } from '@/lib/format';
import { orderedSets, type DraftExercise, type WorkoutDraft } from './draft';

type Item = Parameters<LocalStore['putBatch']>[0][number];

/** Work sets that were prescribed (or added) but not done — the workout is then partial (spec 4.33). */
export function missingWorkSets(d: WorkoutDraft): number {
  let missing = 0;
  for (const e of d.exercises) {
    const work = e.sets.filter((s) => s.setType === 'work');
    const planned = Math.max(work.length, e.planned.workSets);
    missing += e.skipped ? planned : planned - work.filter((s) => s.done).length;
  }
  return missing;
}

export function sessionState(d: WorkoutDraft): SessionsRow['state'] {
  if (d.source === 'spontaneous') return 'spontaneous';
  return missingWorkSets(d) === 0 ? 'complete' : 'partial';
}

const loadColumns = (mode: LoadMode, kg: number | null) => ({
  load_kg: mode === 'external' ? kg : null,
  added_kg: mode === 'bodyweight_added' ? kg : null,
  assist_kg: mode === 'bodyweight_assisted' ? kg : null,
});

function exerciseStatus(e: DraftExercise): SessionExercisesRow['status'] {
  if (e.skipped || !e.sets.some((s) => s.done)) return 'skipped';
  return e.substituteOf ? 'substituted' : 'done';
}

/**
 * Records of a finished workout, parents first, for ONE atomic write together with deleting the draft.
 * Ids come from the draft, so the same workout can never be stored twice. Undone sets are stored as
 * skipped so a missing set never counts as done.
 */
export function sessionRecords(d: WorkoutDraft, now: number): Item[] {
  const finished = new Date(now).toISOString();
  const state = sessionState(d);
  const items: Item[] = [];
  let occurrenceId: string | null = null;
  if (d.source === 'plan' && d.planDayRowId) {
    occurrenceId = deriveId(d.id, 'occ');
    items.push({ table: 'scheduled_occurrences', data: { id: occurrenceId, cycle_week_id: d.cycleWeekId, day_id: d.planDayRowId, scheduled_date: d.scheduledDate ?? d.localDate, state: 'completed', session_id: d.id, resolved_at: finished } });
  }
  const notes = d.review.notes?.trim() ? d.review.notes.trim() : null;
  items.push({
    table: 'sessions',
    data: {
      id: d.id, plan_version_id: d.planVersionId, day_id: d.planDayRowId, occurrence_id: occurrenceId,
      snapshot: { title: d.title, programName: d.programName, day: d.daySnapshot, lighterDay: d.lighterDay, deloadWeek: d.deloadWeek, cycleWeekId: d.cycleWeekId } as never,
      local_date: d.localDate, timezone: d.timezone, started_at: d.startedAt, finished_at: finished,
      paused_seconds: d.pausedSeconds + (d.pausedAt ? Math.max(0, Math.round((now - Date.parse(d.pausedAt)) / 1000)) : 0),
      state, bodyweight_kg: null, notes,
    },
  });
  d.exercises.forEach((e, ordinal) => {
    items.push({
      table: 'session_exercises',
      data: {
        id: e.id, session_id: d.id, exercise_ref: e.exerciseRef, ordinal, superset_group: e.supersetGroup, status: exerciseStatus(e), substitute_of: e.substituteOf, notes: null,
        snapshot: { nameHu: e.nameHu, implement: e.implement, unilateral: e.unilateral, loadMode: e.loadMode, planned: e.planned, restSeconds: e.restSeconds, previousWeightKg: e.previousWeightKg } as never,
      },
    });
    orderedSets(e).forEach((s, setIndex) => {
      const done = s.done && !e.skipped;
      items.push({
        table: 'session_sets',
        data: {
          id: s.id, session_exercise_id: e.id, set_index: setIndex, set_type: s.setType, planned: s.planned as never,
          ...loadColumns(e.loadMode, done ? s.loadKg : null), reps: done ? s.reps : null, rir: done ? s.rir : null, failed: done && s.failed,
          status: done ? 'done' : 'skipped', started_at: s.startedAt, completed_at: done ? s.completedAt : null, rest_seconds: done ? s.restSeconds : null,
        },
      });
    });
  });
  const r = d.review;
  const hasReview = [r.energy, r.fatigue, r.sleepQuality, r.mood, r.soreness, r.stress, r.wellbeing, r.sleepHours].some((v) => v !== null) || !!r.discomfortNote?.trim() || !!notes;
  if (hasReview) {
    items.push({ table: 'session_reviews', data: { id: deriveId(d.id, 'rev'), session_id: d.id, energy: r.energy, fatigue: r.fatigue, sleep_quality: r.sleepQuality, mood: r.mood, soreness: r.soreness, stress: r.stress, wellbeing: r.wellbeing, sleep_hours: r.sleepHours, discomfort_note: r.discomfortNote?.trim() || null, notes } });
  }
  return items;
}

/** Deterministic child uuid derived from the session id (stable across retries). */
export function deriveId(id: string, salt: 'occ' | 'rev'): string {
  const hex = id.replace(/-/g, '');
  const tail = salt === 'occ' ? '0000000000a1' : '0000000000b2';
  const h = `${hex.slice(0, 12)}4${hex.slice(13, 16)}8${hex.slice(17, 20)}${tail}`;
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

/** Finished workouts can be corrected only on the day they were done, in their own time zone (spec 4.37). */
export function canEditSession(s: Pick<SessionsRow, 'local_date' | 'timezone'>, now: Date): boolean {
  return toLocalDate(now, s.timezone) === s.local_date;
}

/** Recomputes a session's state after a same-day correction (never turns a partial into complete silently). */
export function recomputeState(session: SessionsRow, exercises: readonly SessionExercisesRow[], sets: readonly SessionSetsRow[]): SessionsRow['state'] {
  if (session.state === 'spontaneous') return 'spontaneous';
  const mine = new Set(exercises.filter((e) => e.session_id === session.id).map((e) => e.id));
  const work = sets.filter((s) => mine.has(s.session_exercise_id) && s.set_type === 'work' && s.deleted_at === null);
  const planned = exercises.filter((e) => mine.has(e.id)).reduce((n, e) => n + (((e.snapshot as { planned?: { workSets?: number } } | null)?.planned?.workSets) ?? 0), 0);
  const done = work.filter((s) => s.status === 'done').length;
  return done >= Math.max(planned, work.length) ? 'complete' : 'partial';
}
