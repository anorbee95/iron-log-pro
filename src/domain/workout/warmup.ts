import type { Implement, Pattern } from '@/domain/exercise/taxonomy';
import { nearestAchievable } from '@/engine/weights';

/**
 * Exercise-specific warmup suggestion (ILP-06-02, spec 4.6–10). There is no general routine: the
 * number of warmups depends on the implement, the movement and the work weight. Every load is one the
 * owner's equipment can actually make, below the work weight. ENGINEERING ASSUMPTION (E-28): ramps of
 * 40/60/80 % with 8/5/3/2 reps; to be validated with real use.
 */
const RAMPS: Record<number, number[]> = { 1: [0.6], 2: [0.5, 0.75], 3: [0.4, 0.6, 0.8], 4: [0, 0.4, 0.6, 0.8] };
const REPS: Record<number, number[]> = { 1: [5], 2: [8, 3], 3: [8, 5, 2], 4: [10, 8, 5, 2] };
const HEAVY_PATTERNS: readonly Pattern[] = ['squat', 'hinge', 'horizontal_push', 'vertical_push', 'horizontal_pull'];

export function defaultWarmupCount(implement: Implement, pattern: Pattern | null, workKg: number | null): number {
  if (workKg === null || workKg <= 0) return 0;
  if (implement === 'barbell' || implement === 'ez_bar') return pattern !== null && HEAVY_PATTERNS.includes(pattern) && workKg >= 60 ? 3 : workKg >= 30 ? 2 : 1;
  if (implement === 'machine' || implement === 'cable' || implement === 'dumbbell') return workKg >= 20 ? 1 : 0;
  return 0;
}

export function suggestWarmups(workKg: number | null, count: number, achievable: readonly number[]): { loadKg: number; reps: number }[] {
  if (workKg === null || workKg <= 0 || count <= 0 || achievable.length === 0) return [];
  const n = Math.min(4, count);
  const ramp = RAMPS[n] ?? [];
  const reps = REPS[n] ?? [];
  const lightest = Math.min(...achievable);
  const out: { loadKg: number; reps: number }[] = [];
  ramp.forEach((pct, i) => {
    const target = pct === 0 ? lightest : workKg * pct;
    const kg = nearestAchievable(achievable, target, 'down') ?? (target >= lightest ? null : lightest);
    if (kg === null || kg >= workKg || out.some((o) => o.loadKg === kg)) return;
    out.push({ loadKg: kg, reps: reps[i] ?? 5 });
  });
  return out;
}
