import type { LocalStore } from '@/data/local/store';
import type { PlanDaysRow, ProgramsRow, ProgramVersionsRow, ScheduledOccurrencesRow } from '@/data/schema/types.gen';
import type { CatalogExercise } from '@/domain/exercise/taxonomy';
import { cloneWithNewIds } from './template';
import type { PlanConfig } from './types';

// Plan persistence (ILP-04-02, 04-05): every save is a NEW immutable version with fresh row ids.
// Older versions, and the workouts that reference them, are never modified.

export type Lookup = (ref: string) => CatalogExercise | undefined;

export interface ProgramWithVersion {
  program: ProgramsRow;
  version: ProgramVersionsRow;
  config: PlanConfig;
}

export async function versionsOf(store: LocalStore, programId: string): Promise<ProgramVersionsRow[]> {
  return (await store.list('program_versions')).filter((v) => v.program_id === programId).sort((a, b) => b.version - a.version);
}

export const configOf = (v: ProgramVersionsRow) => v.configuration as unknown as PlanConfig;

/** Writes a version row plus its relational day/exercise/set rows (parents first). */
export async function saveVersion(store: LocalStore, program: ProgramsRow, config: PlanConfig, lookup: Lookup, uuid: () => string, note: string | null = null): Promise<ProgramWithVersion> {
  const previous = await versionsOf(store, program.id);
  const frozen = cloneWithNewIds(config, uuid);
  const versionId = uuid();
  type Item = Parameters<LocalStore['putBatch']>[0][number];
  const items: Item[] = [{ table: 'program_versions', data: { id: versionId, program_id: program.id, version: (previous[0]?.version ?? 0) + 1, configuration: frozen as never, note } }];
  for (const [ordinal, d] of frozen.days.entries()) {
    items.push({ table: 'plan_days', data: { id: d.id, version_id: versionId, ordinal, label: d.label, weekday: frozen.schedulingMode === 'weekdays' ? d.weekday : null, time_limit_minutes: d.timeLimitMinutes } });
    for (const [i, e] of d.exercises.entries()) {
      items.push({ table: 'plan_exercises', data: {
        id: e.id, day_id: d.id, exercise_ref: e.exerciseRef, ordinal: i, superset_group: e.supersetGroup, rep_min: e.repMin, rep_max: e.repMax,
        planned_sets: e.workSets, target_rir: e.targetRir, rest_seconds: e.restSeconds, load_mode: lookup(e.exerciseRef)?.loadMode ?? 'external', notes: e.notes || null,
      } });
      for (let w = 0; w < e.warmupSets; w++) {
        items.push({ table: 'plan_sets', data: { plan_exercise_id: e.id, set_index: w, set_type: 'warmup', planned_weight_kg: null, planned_reps: null, rep_min: null, rep_max: null, target_rir: null } });
      }
      for (const o of e.setOverrides) {
        items.push({ table: 'plan_sets', data: { plan_exercise_id: e.id, set_index: 100 + o.setIndex, set_type: 'work', planned_weight_kg: o.plannedWeightKg ?? null, planned_reps: null, rep_min: o.repMin ?? null, rep_max: o.repMax ?? null, target_rir: o.targetRir ?? null } });
      }
    }
  }
  items.push({ table: 'programs', data: { ...program, current_version_id: versionId } });
  const written = await store.putBatch(items);
  const version = written[0] as ProgramVersionsRow;
  const updated = written.at(-1) as ProgramsRow;
  return { program: updated, version, config: frozen };
}

export async function createProgram(store: LocalStore, name: string, config: PlanConfig, source: ProgramsRow['source'], lookup: Lookup, uuid: () => string): Promise<ProgramWithVersion> {
  const program = await store.put('programs', { name: name.trim(), status: 'draft', current_version_id: null, scheduling_mode: config.schedulingMode, source });
  return saveVersion(store, program, config, lookup, uuid, 'Létrehozás');
}

/** Exactly one active program: the previous active one becomes a saved draft first (write order matters). */
export async function activateProgram(store: LocalStore, programId: string): Promise<void> {
  const programs = await store.list('programs');
  for (const p of programs) if (p.status === 'active' && p.id !== programId) await store.put('programs', { ...p, status: 'draft' });
  const target = programs.find((p) => p.id === programId);
  if (target && target.status !== 'active') await store.put('programs', { ...target, status: 'active' });
}

export async function setArchived(store: LocalStore, program: ProgramsRow, archived: boolean): Promise<void> {
  await store.put('programs', { ...program, status: archived ? 'archived' : 'draft' });
}

export async function duplicateProgram(store: LocalStore, program: ProgramsRow, config: PlanConfig, lookup: Lookup, uuid: () => string): Promise<ProgramWithVersion> {
  return createProgram(store, `${program.name} (másolat)`, config, program.source, lookup, uuid);
}

/** Immediate undo of the last save: a new version restoring the previous configuration (history stays linear). */
export async function undoLastSave(store: LocalStore, program: ProgramsRow, lookup: Lookup, uuid: () => string): Promise<ProgramWithVersion | null> {
  const [, previous] = await versionsOf(store, program.id);
  if (!previous) return null;
  return saveVersion(store, program, configOf(previous), lookup, uuid, `Visszavonás (${previous.version}. verzió visszaállítva)`);
}

/** Marks a planned day as skipped: resolved but not completed (ILP-04-06). */
export async function skipDay(store: LocalStore, day: PlanDaysRow, localDate: string, now: () => Date = () => new Date(), cycleWeekId: string | null = null): Promise<ScheduledOccurrencesRow> {
  return store.put('scheduled_occurrences', { cycle_week_id: cycleWeekId, day_id: day.id, scheduled_date: localDate, state: 'skipped', session_id: null, resolved_at: now().toISOString() });
}
