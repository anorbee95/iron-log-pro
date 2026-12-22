import type { CatalogExercise, Muscle } from '@/domain/exercise/taxonomy';
import { blocks } from './edit';
import type { PlanConfig, PlanDay } from './types';

/**
 * Session time estimate (ILP-04-07). ENGINEERING ASSUMPTIONS, to be validated with real logs:
 * work set = 10 s setup + 3.5 s per rep (mid of range); warm-up set = 40 s + 60 s rest;
 * 90 s transition between blocks; rest after every set except the last of the session; in a superset
 * the planned rest follows the pair, with a 15 s switch inside the pair.
 */
export const ESTIMATE_ASSUMPTIONS = { setSetupSec: 10, secPerRep: 3.5, warmupSetSec: 40, warmupRestSec: 60, transitionSec: 90, supersetSwitchSec: 15 };

export function estimateDaySeconds(day: PlanDay): number {
  const A = ESTIMATE_ASSUMPTIONS;
  const bs = blocks(day.exercises);
  let total = 0;
  bs.forEach((b, bi) => {
    const lastBlock = bi === bs.length - 1;
    for (const e of b) total += e.warmupSets * (A.warmupSetSec + A.warmupRestSec);
    const rounds = Math.max(...b.map((e) => e.workSets));
    for (let r = 0; r < rounds; r++) {
      for (const e of b) if (r < e.workSets) total += A.setSetupSec + A.secPerRep * ((e.repMin + e.repMax) / 2);
      if (b.length === 2) total += A.supersetSwitchSec;
      const lastRound = r === rounds - 1;
      if (!(lastBlock && lastRound)) total += lastRound ? 0 : Math.max(...b.map((e) => e.restSeconds));
    }
    if (!lastBlock) total += A.transitionSec;
  });
  return Math.round(total);
}

/** Direct weekly work sets per primary muscle (warm-ups excluded; secondary muscles not added). */
export function weeklyDirectSets(config: PlanConfig, lookup: (ref: string) => CatalogExercise | undefined): Map<Muscle, number> {
  const out = new Map<Muscle, number>();
  for (const d of config.days) for (const e of d.exercises) {
    const ex = lookup(e.exerciseRef);
    if (ex) out.set(ex.primaryMuscle, (out.get(ex.primaryMuscle) ?? 0) + e.workSets);
  }
  return out;
}

/** Indirect (secondary) sets, reported separately and weighted 0.5 (assumption, TRAINING_ENGINE_SPEC §6). */
export function weeklyIndirectSets(config: PlanConfig, lookup: (ref: string) => CatalogExercise | undefined, weight = 0.5): Map<Muscle, number> {
  const out = new Map<Muscle, number>();
  for (const d of config.days) for (const e of d.exercises) {
    for (const m of lookup(e.exerciseRef)?.secondaryMuscles ?? []) out.set(m, (out.get(m) ?? 0) + e.workSets * weight);
  }
  return out;
}

/** Days per week on which a muscle gets direct work. */
export function weeklyFrequency(config: PlanConfig, lookup: (ref: string) => CatalogExercise | undefined): Map<Muscle, number> {
  const out = new Map<Muscle, number>();
  for (const d of config.days) {
    const hit = new Set(d.exercises.map((e) => lookup(e.exerciseRef)?.primaryMuscle).filter(Boolean) as Muscle[]);
    hit.forEach((m) => out.set(m, (out.get(m) ?? 0) + 1));
  }
  return out;
}
