import type { CatalogExercise, LoadMode } from '@/domain/exercise/taxonomy';
import type { PlanDay, PlanExercise, Rir } from '@/domain/program/types';
import { applyDeload } from '@/engine/cycle';
import { effectiveTargetRir, type MethodConfig } from '@/engine/method';
import { doubleProgression, returnRecommendation } from '@/engine/progression';
import type { LoggedSet } from '@/engine/types';
import { nearestAchievable } from '@/engine/weights';
import { DEFAULT_REST, DRAFT_VERSION, emptyReview, newSet, nextFocus, type DraftExercise, type DraftSet, type ReviewRatings, type Suggestion, type WorkoutDraft } from './draft';
import { suggestWarmups } from './warmup';

/** Everything the builder needs, injected so it stays pure and testable. */
export interface BuildContext {
  lookup: (ref: string) => CatalogExercise | undefined;
  achievableFor: (e: CatalogExercise) => number[];
  /** Logged sets per exercise id (all finished sessions). */
  history: ReadonlyMap<string, readonly LoggedSet[]>;
  method: MethodConfig;
  uuid: () => string;
  now: number;
  localDate: string;
  timezone: string;
  /** Iron Coach switched off → no engine suggestions (spec: global off stops new advice). */
  coachEnabled?: boolean;
}

export interface CycleWeekContext {
  id: string;
  phase: 'loading' | 'deload';
  targetRir: Rir | null;
  volumeFactor: number;
  loadFactor: number;
}

/** The value the user enters for an exercise's load mode (external load, added load or assistance). */
export function enteredLoad(s: Pick<LoggedSet, 'loadKg' | 'addedKg' | 'assistKg'>, mode: LoadMode): number | null {
  if (mode === 'external') return s.loadKg;
  if (mode === 'bodyweight_added') return s.addedKg;
  if (mode === 'bodyweight_assisted') return s.assistKg;
  return null;
}

/** Work weight of the most recent session with this exercise: its heaviest completed work set. */
export function previousWorkWeight(history: readonly LoggedSet[] | undefined, mode: LoadMode): { kg: number | null; date: string | null } {
  const work = (history ?? []).filter((s) => s.setType === 'work' && s.status === 'done');
  const lastDate = work.reduce<string | null>((m, s) => (m === null || s.date > m ? s.date : m), null);
  if (lastDate === null || mode === 'bodyweight') return { kg: null, date: lastDate };
  const loads = work.filter((s) => s.date === lastDate).map((s) => enteredLoad(s, mode)).filter((x): x is number => x !== null);
  return { kg: loads.length ? (mode === 'bodyweight_assisted' ? Math.min(...loads) : Math.max(...loads)) : null, date: lastDate };
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

function suggestionFor(ctx: BuildContext, pe: Pick<PlanExercise, 'exerciseRef' | 'workSets' | 'repMax' | 'targetRir'>, entry: CatalogExercise, achievable: number[], prev: { kg: number | null; date: string | null }): Suggestion | null {
  const history = ctx.history.get(pe.exerciseRef) ?? [];
  if (prev.date && prev.kg !== null) {
    const ret = returnRecommendation(pe.exerciseRef, prev.kg, daysBetween(prev.date, ctx.localDate), achievable);
    if (ret) return { kind: ret.kind, loadKg: ret.after.loadKg, reasonHu: ret.reasonHu, largeJump: false };
  }
  if (entry.loadMode !== 'external' && entry.loadMode !== 'bodyweight_added') return null;
  const rec = doubleProgression({ exerciseRef: pe.exerciseRef, history, prescribedSets: pe.workSets, repMax: pe.repMax, targetRir: pe.targetRir, incrementKg: ctx.method.incrementKg, achievable, method: ctx.method });
  if (rec.kind !== 'progression.increase' && rec.kind !== 'progression.reduce') return null;
  return { kind: rec.kind, loadKg: rec.after.loadKg, reasonHu: rec.reasonHu, largeJump: rec.after.largeJump };
}

/** Builds one draft exercise from a planned exercise, applying week targets and an optional deload. */
export function draftExercise(ctx: BuildContext, pe: PlanExercise, opts: { week: CycleWeekContext | null; lighter: { volumeFactor: number; loadFactor: number } | null; restOverride?: number }): DraftExercise | null {
  const entry = ctx.lookup(pe.exerciseRef);
  if (!entry) return null;
  const achievable = ctx.achievableFor(entry);
  const prev = previousWorkWeight(ctx.history.get(pe.exerciseRef), entry.loadMode);
  const deload = opts.lighter ?? (opts.week?.phase === 'deload' ? opts.week : null);
  const baseKg = entry.loadMode === 'bodyweight' ? null : (pe.plannedWeightKg ?? prev.kg);
  const d = deload ? applyDeload(pe.workSets, baseKg, deload) : { workSets: pe.workSets, plannedKg: baseKg };
  const fit = (kg: number | null) => (kg === null || !deload || achievable.length === 0 ? kg : (nearestAchievable(achievable, kg, 'down') ?? kg));
  const weekRir = deload && opts.week?.phase !== 'deload' ? ctx.method.deload.rir : (opts.week?.targetRir ?? null);
  const sets: DraftSet[] = Array.from({ length: d.workSets }, (_, i) => {
    const o = pe.setOverrides.find((s) => s.setIndex === i);
    const plannedKg = o?.plannedWeightKg !== undefined ? fit(deload ? o.plannedWeightKg * deload.loadFactor : o.plannedWeightKg) : (pe.plannedWeightKg === null ? null : fit(d.plannedKg));
    const prefill = entry.loadMode === 'bodyweight' ? null : (plannedKg ?? fit(d.plannedKg));
    return newSet(ctx.uuid(), 'work', { repMin: o?.repMin ?? pe.repMin, repMax: o?.repMax ?? pe.repMax, targetRir: effectiveTargetRir(o?.targetRir, deload ? null : pe.targetRir, weekRir), weightKg: plannedKg }, prefill);
  });
  const firstWork = sets[0]?.loadKg ?? null;
  const warmups = suggestWarmups(firstWork, pe.warmupSets, achievable).map((w) => newSet(ctx.uuid(), 'warmup', { repMin: w.reps, repMax: w.reps, targetRir: null, weightKg: w.loadKg }, w.loadKg, w.reps));
  return {
    id: ctx.uuid(), exerciseRef: pe.exerciseRef, nameHu: entry.nameHu, implement: entry.implement, unilateral: entry.unilateral, loadMode: entry.loadMode,
    supersetGroup: pe.supersetGroup, planExerciseId: pe.id, skipped: false, substituteOf: null, restSeconds: opts.restOverride ?? pe.restSeconds,
    planned: { workSets: d.workSets, repMin: pe.repMin, repMax: pe.repMax, targetRir: pe.targetRir, weightKg: pe.plannedWeightKg === null ? null : d.plannedKg },
    previousWeightKg: prev.kg, suggestion: deload || ctx.coachEnabled === false ? null : suggestionFor(ctx, pe, entry, achievable, prev), sets: [...warmups, ...sets],
  };
}

interface StartInput {
  source: WorkoutDraft['source'];
  title: string;
  programName: string | null;
  planVersionId: string | null;
  planDayRowId: string | null;
  scheduledDate: string | null;
  day: PlanDay | null;
  week: CycleWeekContext | null;
  lighterDay: boolean;
  review?: ReviewRatings;
}

/** One-tap start (ILP-06-01): a ready draft with targets and prefilled weights, nothing else asked. */
export function startWorkout(ctx: BuildContext, input: StartInput): WorkoutDraft {
  const lighter = input.lighterDay ? { volumeFactor: ctx.method.deload.volumeFactor, loadFactor: ctx.method.deload.loadFactor } : null;
  const exercises = (input.day?.exercises ?? []).map((pe) => draftExercise(ctx, pe, { week: input.week, lighter })).filter((e): e is DraftExercise => e !== null);
  const at = new Date(ctx.now).toISOString();
  const draft: WorkoutDraft = {
    id: ctx.uuid(), version: DRAFT_VERSION, source: input.source, title: input.title, programName: input.programName,
    planVersionId: input.planVersionId, planDayRowId: input.planDayRowId, cycleWeekId: input.week?.id ?? null, scheduledDate: input.scheduledDate,
    lighterDay: input.lighterDay, deloadWeek: input.week?.phase === 'deload', daySnapshot: input.day,
    localDate: ctx.localDate, timezone: ctx.timezone, startedAt: at, pausedSeconds: 0, pausedAt: null,
    exercises, focus: null, rest: null, review: input.review ?? emptyReview(), updatedAt: at,
  };
  return { ...draft, focus: nextFocus(draft, null) };
}

/** A free-standing exercise (spontaneous workout or added mid-workout) with the method's defaults. */
export function adHocExercise(ctx: BuildContext, entry: CatalogExercise): DraftExercise | null {
  const pe: PlanExercise = {
    id: ctx.uuid(), exerciseRef: entry.id, supersetGroup: null, workSets: Math.min(3, ctx.method.workSets), warmupSets: 0,
    repMin: ctx.method.repMin, repMax: ctx.method.repMax, targetRir: null, restSeconds: DEFAULT_REST, plannedWeightKg: null, notes: '', setOverrides: [],
  };
  const e = draftExercise(ctx, pe, { week: null, lighter: null });
  return e ? { ...e, planExerciseId: null } : null;
}

/** Turns a finished session back into a day template ("másolat" start). */
export function dayFromSession(label: string, exercises: { exerciseRef: string; supersetGroup: string | null; restSeconds: number | null; sets: { setType: 'work' | 'warmup'; reps: number | null; loadKg: number | null; repMin: number | null; repMax: number | null }[] }[], uuid: () => string): PlanDay {
  return {
    id: uuid(), label, weekday: null, timeLimitMinutes: null,
    exercises: exercises.map((e) => {
      const work = e.sets.filter((s) => s.setType === 'work');
      const reps = work.map((s) => s.reps).filter((r): r is number => r !== null && r > 0);
      const repMin = work[0]?.repMin ?? (reps.length ? Math.min(...reps) : 8);
      const repMax = Math.max(repMin, work[0]?.repMax ?? (reps.length ? Math.max(...reps) : 12));
      return {
        id: uuid(), exerciseRef: e.exerciseRef, supersetGroup: e.supersetGroup, workSets: Math.max(1, work.length), warmupSets: e.sets.filter((s) => s.setType === 'warmup').length,
        repMin, repMax, targetRir: null, restSeconds: e.restSeconds ?? DEFAULT_REST, plannedWeightKg: null, notes: '', setOverrides: [],
      };
    }),
  };
}
