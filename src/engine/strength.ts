import { rirValue, type LoggedSet } from './types';
import type { Rir } from '@/domain/program/types';

// Estimated 1RM (spec §6): Epley w × (1 + reps/30); 1 rep = the weight; valid for 2–10 reps (assumption).
export const E1RM_VALID_REPS = { min: 2, max: 10 } as const;

export function e1rm(weightKg: number, reps: number): number | null {
  if (weightKg <= 0 || reps < 1) return null;
  if (reps === 1) return weightKg;
  if (reps < E1RM_VALID_REPS.min || reps > E1RM_VALID_REPS.max) return null;
  return Math.round(weightKg * (1 + reps / 30) * 100) / 100;
}

/** RIR-adjusted: reps + known exact RIR (never '5+' or unknown), still within the valid range. */
export function e1rmRirAdjusted(weightKg: number, reps: number, rir: Rir | null): number | null {
  if (rir === null || rir === '5+') return null;
  return e1rm(weightKg, reps + Number(rir));
}

/** Load used for comparisons: external load, or bodyweight added/assisted kept as signed extra load. */
export function comparableLoad(s: Pick<LoggedSet, 'loadKg' | 'addedKg' | 'assistKg'>): number | null {
  if (s.loadKg !== null) return s.loadKg;
  if (s.addedKg !== null) return s.addedKg;
  if (s.assistKg !== null) return -s.assistKg;
  return null;
}

/** Best completed work set of one session by load, then reps, then RIR (higher RIR = easier = better). */
export function bestSet(sets: readonly LoggedSet[]): LoggedSet | null {
  const work = sets.filter((s) => s.setType === 'work' && s.status === 'done' && s.reps !== null && comparableLoad(s) !== null);
  return work.reduce<LoggedSet | null>((best, s) => {
    if (!best) return s;
    const a = comparableLoad(s) ?? 0;
    const b = comparableLoad(best) ?? 0;
    if (a !== b) return a > b ? s : best;
    if ((s.reps ?? 0) !== (best.reps ?? 0)) return (s.reps ?? 0) > (best.reps ?? 0) ? s : best;
    return (rirValue(s.rir) ?? -1) > (rirValue(best.rir) ?? -1) ? s : best;
  }, null);
}
