import { newDay, newExercise } from './edit';
import type { PlanConfig } from './types';

/** The only built-in template (product decision 1.x): Upper/Lower, four days, sequence scheduling. */
export function upperLowerTemplate(uuid: () => string): PlanConfig {
  const ex = (ref: string, p: Parameters<typeof newExercise>[2] = {}) => newExercise(uuid, ref, p);
  return {
    schemaVersion: 1,
    schedulingMode: 'sequence',
    days: [
      newDay(uuid, 'Felsőtest A', { exercises: [
        ex('barbell_bench_press', { warmupSets: 2, repMin: 6, repMax: 8, restSeconds: 150 }),
        ex('barbell_row', { warmupSets: 1, repMin: 6, repMax: 10, restSeconds: 150 }),
        ex('seated_db_press', { repMin: 8, repMax: 12, restSeconds: 120 }),
        ex('lat_pulldown', { repMin: 8, repMax: 12, restSeconds: 120 }),
        ex('db_lateral_raise', { repMin: 12, repMax: 15, restSeconds: 90 }),
        ex('ez_curl', { workSets: 2, repMin: 10, repMax: 12, restSeconds: 90 }),
        ex('triceps_pushdown', { workSets: 2, repMin: 10, repMax: 12, restSeconds: 90 }),
      ] }),
      newDay(uuid, 'Alsótest A', { exercises: [
        ex('back_squat', { warmupSets: 2, repMin: 5, repMax: 8, restSeconds: 150 }),
        ex('romanian_deadlift', { warmupSets: 1, repMin: 8, repMax: 10, restSeconds: 150 }),
        ex('bulgarian_split_squat', { repMin: 8, repMax: 12, restSeconds: 120 }),
        ex('lying_leg_curl', { repMin: 10, repMax: 12, restSeconds: 90 }),
        ex('db_standing_calf_raise', { repMin: 10, repMax: 15, restSeconds: 90 }),
        ex('hanging_knee_raise', { workSets: 2, repMin: 10, repMax: 15, targetRir: '2', restSeconds: 60 }),
      ] }),
      newDay(uuid, 'Felsőtest B', { exercises: [
        ex('overhead_press', { warmupSets: 2, repMin: 6, repMax: 8, restSeconds: 150 }),
        ex('pull_up', { repMin: 6, repMax: 10, restSeconds: 150 }),
        ex('incline_db_press', { repMin: 8, repMax: 12, restSeconds: 120 }),
        ex('chest_supported_db_row', { repMin: 8, repMax: 12, restSeconds: 120 }),
        ex('face_pull', { workSets: 2, repMin: 12, repMax: 15, restSeconds: 90 }),
        ex('hammer_curl', { workSets: 2, repMin: 10, repMax: 12, restSeconds: 90 }),
        ex('overhead_db_extension', { workSets: 2, repMin: 10, repMax: 12, restSeconds: 90 }),
      ] }),
      newDay(uuid, 'Alsótest B', { exercises: [
        ex('deadlift', { warmupSets: 2, workSets: 3, repMin: 4, repMax: 6, restSeconds: 150 }),
        ex('front_squat', { warmupSets: 1, repMin: 6, repMax: 8, restSeconds: 150 }),
        ex('hip_thrust', { repMin: 8, repMax: 12, restSeconds: 120 }),
        ex('leg_extension', { repMin: 10, repMax: 15, restSeconds: 90 }),
        ex('seated_db_calf_raise', { repMin: 12, repMax: 15, restSeconds: 90 }),
        ex('cable_crunch', { workSets: 2, repMin: 10, repMax: 15, restSeconds: 60 }),
      ] }),
    ],
  };
}

export const emptyPlan = (uuid: () => string): PlanConfig => ({ schemaVersion: 1, schedulingMode: 'sequence', days: [newDay(uuid, '1. nap')] });

/** Deep copy with fresh ids for every day, exercise and superset group (plan duplication, ILP-04-02). */
export function cloneWithNewIds(c: PlanConfig, uuid: () => string): PlanConfig {
  const groups = new Map<string, string>();
  const g = (id: string | null) => (id ? (groups.get(id) ?? (groups.set(id, uuid()), groups.get(id) ?? null)) : null);
  return { ...c, days: c.days.map((d) => ({ ...d, id: uuid(), exercises: d.exercises.map((e) => ({ ...e, id: uuid(), supersetGroup: g(e.supersetGroup), setOverrides: e.setOverrides.map((o) => ({ ...o })) })) })) };
}
