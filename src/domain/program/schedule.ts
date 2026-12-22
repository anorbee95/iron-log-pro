import type { PlanConfig, PlanDay } from './types';

export interface ResolvedOccurrence {
  /** Position of the resolved day in its plan version (stable across versions). */
  ordinal: number;
  state: 'completed' | 'skipped';
  /** Local date (YYYY-MM-DD) the occurrence was resolved for. */
  date: string;
  resolvedAt: string;
}

/** ISO weekday (1 = Monday) of a YYYY-MM-DD local date. */
export function isoWeekday(localDate: string): number {
  const [y, m, d] = localDate.split('-').map(Number) as [number, number, number];
  return ((new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7) + 1;
}

const addDays = (localDate: string, n: number) => {
  const [y, m, d] = localDate.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

export interface NextWorkout {
  day: PlanDay;
  /** For weekday scheduling: the date it is planned for; null for sequence scheduling. */
  date: string | null;
}

/**
 * Next planned workout (ILP-04-06). Sequence mode: the day after the most recently resolved one
 * (completed OR skipped — a skip resolves the day but is not a completion). Weekday mode: the first day
 * from today on whose weekday has no resolution yet for that date. Spontaneous workouts are not passed
 * in here, so they never advance the plan.
 */
export function nextWorkout(config: PlanConfig, resolved: readonly ResolvedOccurrence[], today: string): NextWorkout | null {
  if (config.days.length === 0) return null;
  if (config.schedulingMode === 'sequence') {
    const last = [...resolved].sort((a, b) => a.resolvedAt.localeCompare(b.resolvedAt)).at(-1);
    if (!last) return { day: config.days[0] as PlanDay, date: null };
    return { day: config.days[(last.ordinal + 1) % config.days.length] as PlanDay, date: null };
  }
  for (let offset = 0; offset < 7; offset++) {
    const date = addDays(today, offset);
    const i = config.days.findIndex((d) => d.weekday === isoWeekday(date));
    const day = config.days[i];
    if (day && !resolved.some((r) => r.ordinal === i && r.date === date)) return { day, date };
  }
  // Every day of the coming week already resolved: the first planned weekday of the following week.
  for (let offset = 7; offset < 14; offset++) {
    const date = addDays(today, offset);
    const day = config.days.find((d) => d.weekday === isoWeekday(date));
    if (day) return { day, date };
  }
  return null;
}
