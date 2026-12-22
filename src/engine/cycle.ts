import type { Rir } from '@/domain/program/types';
import type { MethodConfig } from './method';

// Mesocycle lifecycle (ILP-05-01, spec §4).

export interface CycleWeekPlan {
  weekIndex: number;
  phase: 'loading' | 'deload';
  targetRir: Rir;
  volumeFactor: number;
  loadFactor: number;
}

/** Weekly targets: decreasing RIR over loading weeks; the last week is a planned deload when enabled. */
export function planCycleWeeks(m: Pick<MethodConfig, 'cycleLengthWeeks' | 'rirByWeek' | 'deload'>): CycleWeekPlan[] {
  return Array.from({ length: m.cycleLengthWeeks }, (_, i) => {
    const deload = m.deload.enabled && i === m.cycleLengthWeeks - 1;
    return {
      weekIndex: i + 1,
      phase: deload ? 'deload' : 'loading',
      targetRir: deload ? m.deload.rir : ((m.rirByWeek[i] ?? m.rirByWeek.at(-1) ?? '2') as Rir),
      volumeFactor: deload ? m.deload.volumeFactor : 1,
      loadFactor: deload ? m.deload.loadFactor : 1,
    };
  });
}

export interface WeekOccurrence {
  weekIndex: number;
  state: 'planned' | 'completed' | 'skipped';
}

export interface CycleProgress {
  currentWeek: number;
  /** Resolved = completed or skipped; spontaneous sessions are not occurrences and never count. */
  resolvedPct: number;
  completionPct: number;
  finished: boolean;
}

/**
 * The cycle advances to the next week only when every planned day of the current week is resolved
 * (completed or skipped). A paused cycle never advances.
 */
export function cycleProgress(lengthWeeks: number, daysPerWeek: number, occurrences: readonly WeekOccurrence[], paused: boolean, storedWeek: number): CycleProgress {
  const resolved = occurrences.filter((o) => o.state !== 'planned');
  const completed = occurrences.filter((o) => o.state === 'completed');
  const planned = occurrences.length;
  let week = storedWeek;
  if (!paused) {
    week = 1;
    while (week <= lengthWeeks && resolved.filter((o) => o.weekIndex === week).length >= daysPerWeek) week++;
  }
  const finished = !paused && week > lengthWeeks;
  return {
    currentWeek: Math.min(week, lengthWeeks),
    resolvedPct: planned ? Math.round((resolved.length / planned) * 100) : 0,
    completionPct: planned ? Math.round((completed.length / planned) * 100) : 0,
    finished,
  };
}

/** Deload applied to a planned exercise for one session (lighter day or deload week). */
export function applyDeload(workSets: number, plannedKg: number | null, week: Pick<CycleWeekPlan, 'volumeFactor' | 'loadFactor'>) {
  return { workSets: Math.max(1, Math.round(workSets * week.volumeFactor)), plannedKg: plannedKg === null ? null : Math.round(plannedKg * week.loadFactor * 100) / 100 };
}
