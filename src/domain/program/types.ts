import type { RIR_VALUES } from '@/data/schema/model';

export type Rir = (typeof RIR_VALUES)[number];
export type SchedulingMode = 'weekdays' | 'sequence';

/** Per-set target override (ILP-04-03). Unset fields inherit from the exercise. */
export interface SetOverride {
  setIndex: number;
  repMin?: number;
  repMax?: number;
  targetRir?: Rir;
  plannedWeightKg?: number;
}

export interface PlanExercise {
  id: string;
  exerciseRef: string;
  /** Exactly two adjacent exercises share a group id (superset). */
  supersetGroup: string | null;
  workSets: number;
  warmupSets: number;
  repMin: number;
  repMax: number;
  targetRir: Rir | null;
  restSeconds: number;
  /** Barbell: total load; dumbbell/kettlebell: per implement; bodyweight: added (+) or assisted load. */
  plannedWeightKg: number | null;
  notes: string;
  setOverrides: SetOverride[];
}

export interface PlanDay {
  id: string;
  label: string;
  /** ISO weekday 1 = hétfő … 7 = vasárnap (weekday scheduling only). */
  weekday: number | null;
  timeLimitMinutes: number | null;
  exercises: PlanExercise[];
}

/** Immutable program configuration stored in pro.program_versions.configuration. */
export interface PlanConfig {
  schemaVersion: 1;
  schedulingMode: SchedulingMode;
  days: PlanDay[];
}

export const DEFAULT_REST_SECONDS = 150;
export const MAX_REST_SECONDS = 900;
export const WEEKDAYS_HU = ['hétfő', 'kedd', 'szerda', 'csütörtök', 'péntek', 'szombat', 'vasárnap'] as const;
