import type { MusclePrioritiesRow } from '@/data/schema/types.gen';
import type { CatalogExercise, Muscle } from '@/domain/exercise/taxonomy';
import type { PlanConfig } from '@/domain/program/types';
import { workSets, type Dataset } from './dataset';
import { addDays, inPeriod, mondayOf, type Period } from './metrics';

// Muscle list and volume (ILP-07-04, spec 2.25, 5.18–24). A simple list — main muscle groups and the
// three deltoid heads — no anatomical heatmap. A work set counts as DIRECT only for the exercise's
// primary muscle; secondary muscles get a separate, clearly estimated INDIRECT figure (0.5 per set,
// ENGINEERING ASSUMPTION E-35) that is never added to the direct count.

export const MUSCLE_GROUPS = [
  { key: 'chest', label: 'Mell', muscles: ['chest'] },
  { key: 'back', label: 'Hát', muscles: ['lats', 'upper_back'] },
  { key: 'traps', label: 'Csuklyásizom', muscles: ['traps'] },
  { key: 'front_delts', label: 'Elülső váll', muscles: ['front_delts'] },
  { key: 'side_delts', label: 'Oldalsó váll', muscles: ['side_delts'] },
  { key: 'rear_delts', label: 'Hátsó váll', muscles: ['rear_delts'] },
  { key: 'biceps', label: 'Bicepsz', muscles: ['biceps'] },
  { key: 'triceps', label: 'Tricepsz', muscles: ['triceps'] },
  { key: 'forearms', label: 'Alkar', muscles: ['forearms'] },
  { key: 'core', label: 'Has', muscles: ['abs', 'obliques'] },
  { key: 'lower_back', label: 'Gerincfeszítők', muscles: ['lower_back'] },
  { key: 'glutes', label: 'Farizom', muscles: ['glutes'] },
  { key: 'quads', label: 'Combfeszítő', muscles: ['quads'] },
  { key: 'hamstrings', label: 'Combhajlító', muscles: ['hamstrings'] },
  { key: 'hips', label: 'Comb belső és külső', muscles: ['adductors', 'abductors'] },
  { key: 'calves', label: 'Vádli', muscles: ['calves'] },
] as const satisfies readonly { key: string; label: string; muscles: readonly Muscle[] }[];

export type GroupKey = (typeof MUSCLE_GROUPS)[number]['key'];
export const INDIRECT_FACTOR = 0.5;

export const groupOf = (m: Muscle): GroupKey => (MUSCLE_GROUPS.find((g) => (g.muscles as readonly Muscle[]).includes(m))?.key ?? 'core') as GroupKey;

export interface MuscleRow {
  key: GroupKey;
  label: string;
  /** Average weekly direct work sets in the period. */
  directPerWeek: number;
  /** Average weekly estimated indirect sets (separate field, never added to direct). */
  indirectPerWeek: number;
  /** Average sessions per week with at least one direct set. */
  frequencyPerWeek: number;
  /** Weekly direct sets in the active plan; null without a plan. */
  plannedPerWeek: number | null;
  target: { min: number | null; max: number | null } | null;
  status: 'below' | 'within' | 'above' | 'none';
}

/** Planned weekly direct sets per group: every plan day counts once per week (E-35). */
export function plannedDirectSets(config: PlanConfig | null, lookup: (ref: string) => CatalogExercise | undefined): Map<GroupKey, number> {
  const out = new Map<GroupKey, number>();
  for (const d of config?.days ?? []) for (const e of d.exercises) {
    const entry = lookup(e.exerciseRef);
    if (entry) out.set(groupOf(entry.primaryMuscle), (out.get(groupOf(entry.primaryMuscle)) ?? 0) + e.workSets);
  }
  return out;
}

export function muscleVolume(ds: Dataset, p: Pick<Period, 'start' | 'end'>, today: string, opts: { priorities: readonly MusclePrioritiesRow[]; planned: Map<GroupKey, number> | null }): MuscleRow[] {
  const last = p.end < today ? p.end : today;
  let weeks = 0;
  for (let w = mondayOf(p.start); w <= last; w = addDays(w, 7)) weeks++;
  weeks = Math.max(1, weeks);
  const direct = new Map<GroupKey, number>();
  const indirect = new Map<GroupKey, number>();
  const sessionsHit = new Map<GroupKey, number>();
  for (const s of ds.sessions) {
    if (!inPeriod(s.date, p)) continue;
    const hit = new Set<GroupKey>();
    for (const e of s.exercises) {
      const n = workSets(e).length;
      if (!n || !e.entry) continue;
      const g = groupOf(e.entry.primaryMuscle);
      direct.set(g, (direct.get(g) ?? 0) + n);
      hit.add(g);
      const secondary = new Set(e.entry.secondaryMuscles.map(groupOf).filter((x) => x !== g));
      for (const sg of secondary) indirect.set(sg, (indirect.get(sg) ?? 0) + n * INDIRECT_FACTOR);
    }
    for (const g of hit) sessionsHit.set(g, (sessionsHit.get(g) ?? 0) + 1);
  }
  const r1 = (v: number) => Math.round(v * 10) / 10;
  return MUSCLE_GROUPS.map((g) => {
    const pr = opts.priorities.filter((x) => x.deleted_at === null && (g.muscles as readonly string[]).includes(x.muscle_id));
    const mins = pr.map((x) => x.target_min_sets).filter((x): x is number => x !== null);
    const maxs = pr.map((x) => x.target_max_sets).filter((x): x is number => x !== null);
    const target = mins.length || maxs.length ? { min: mins.length ? mins.reduce((a, b) => a + b, 0) : null, max: maxs.length ? maxs.reduce((a, b) => a + b, 0) : null } : null;
    const perWeek = r1((direct.get(g.key) ?? 0) / weeks);
    const status: MuscleRow['status'] = !target ? 'none' : target.min !== null && perWeek < target.min ? 'below' : target.max !== null && perWeek > target.max ? 'above' : 'within';
    return {
      key: g.key, label: g.label, directPerWeek: perWeek, indirectPerWeek: r1((indirect.get(g.key) ?? 0) / weeks), frequencyPerWeek: r1((sessionsHit.get(g.key) ?? 0) / weeks),
      plannedPerWeek: opts.planned ? (opts.planned.get(g.key) ?? 0) : null, target, status,
    };
  });
}

/** Simple balance pairs (direct sets): antagonists side by side, no score. */
export const BALANCE_PAIRS: [GroupKey, GroupKey][] = [['chest', 'back'], ['quads', 'hamstrings'], ['biceps', 'triceps'], ['front_delts', 'rear_delts']];
