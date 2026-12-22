import { RIR_VALUES } from '@/data/schema/model';
import { DEFAULT_REST_SECONDS, MAX_REST_SECONDS, type PlanConfig, type PlanDay, type PlanExercise } from './types';

// Pure, immutable editing operations for a plan configuration (ILP-04-02 … 04-04).

export function newExercise(uuid: () => string, exerciseRef: string, partial: Partial<PlanExercise> = {}): PlanExercise {
  return { id: uuid(), exerciseRef, supersetGroup: null, workSets: 3, warmupSets: 0, repMin: 8, repMax: 12, targetRir: '2', restSeconds: DEFAULT_REST_SECONDS, plannedWeightKg: null, notes: '', setOverrides: [], ...partial };
}

export function newDay(uuid: () => string, label: string, partial: Partial<PlanDay> = {}): PlanDay {
  return { id: uuid(), label, weekday: null, timeLimitMinutes: null, exercises: [], ...partial };
}

const mapDay = (c: PlanConfig, dayId: string, fn: (d: PlanDay) => PlanDay): PlanConfig => ({ ...c, days: c.days.map((d) => (d.id === dayId ? fn(d) : d)) });

export const updateDay = (c: PlanConfig, dayId: string, patch: Partial<Omit<PlanDay, 'id' | 'exercises'>>) => mapDay(c, dayId, (d) => ({ ...d, ...patch }));
export const addDay = (c: PlanConfig, day: PlanDay): PlanConfig => ({ ...c, days: [...c.days, day] });
export const removeDay = (c: PlanConfig, dayId: string): PlanConfig => ({ ...c, days: c.days.filter((d) => d.id !== dayId) });

/** Copy of a day with fresh ids (superset pairs keep pairing via new group ids). */
export function duplicateDay(c: PlanConfig, dayId: string, uuid: () => string): PlanConfig {
  const i = c.days.findIndex((d) => d.id === dayId);
  const src = c.days[i];
  if (!src) return c;
  const groups = new Map<string, string>();
  const copy: PlanDay = {
    ...src, id: uuid(), label: `${src.label} (másolat)`, weekday: null,
    exercises: src.exercises.map((e) => ({ ...e, id: uuid(), setOverrides: e.setOverrides.map((o) => ({ ...o })), supersetGroup: e.supersetGroup ? (groups.get(e.supersetGroup) ?? groups.set(e.supersetGroup, uuid()).get(e.supersetGroup) ?? null) : null })),
  };
  return { ...c, days: [...c.days.slice(0, i + 1), copy, ...c.days.slice(i + 1)] };
}

export const addExercise = (c: PlanConfig, dayId: string, ex: PlanExercise) => mapDay(c, dayId, (d) => ({ ...d, exercises: [...d.exercises, ex] }));

export const updateExercise = (c: PlanConfig, dayId: string, exId: string, patch: Partial<Omit<PlanExercise, 'id'>>) =>
  mapDay(c, dayId, (d) => ({ ...d, exercises: d.exercises.map((e) => (e.id === exId ? { ...e, ...patch } : e)) }));

/** Removing one half of a superset dissolves the pair. */
export const removeExercise = (c: PlanConfig, dayId: string, exId: string) =>
  mapDay(c, dayId, (d) => {
    const group = d.exercises.find((e) => e.id === exId)?.supersetGroup;
    return { ...d, exercises: d.exercises.filter((e) => e.id !== exId).map((e) => (group && e.supersetGroup === group ? { ...e, supersetGroup: null } : e)) };
  });

export function duplicateExercise(c: PlanConfig, dayId: string, exId: string, uuid: () => string): PlanConfig {
  return mapDay(c, dayId, (d) => {
    const i = d.exercises.findIndex((e) => e.id === exId);
    const src = d.exercises[i];
    if (!src) return d;
    // Insert after the whole superset so the pair stays intact.
    const end = src.supersetGroup && d.exercises[i + 1]?.supersetGroup === src.supersetGroup ? i + 1 : i;
    const copy = { ...src, id: uuid(), supersetGroup: null, setOverrides: src.setOverrides.map((o) => ({ ...o })) };
    return { ...d, exercises: [...d.exercises.slice(0, end + 1), copy, ...d.exercises.slice(end + 1)] };
  });
}

/** Blocks = single exercises or superset pairs; moving always moves whole blocks. */
export function blocks(exercises: readonly PlanExercise[]): PlanExercise[][] {
  const out: PlanExercise[][] = [];
  for (let i = 0; i < exercises.length; i++) {
    const e = exercises[i] as PlanExercise;
    const next = exercises[i + 1];
    if (e.supersetGroup && next?.supersetGroup === e.supersetGroup) {
      out.push([e, next]);
      i++;
    } else out.push([e]);
  }
  return out;
}

export const moveExercise = (c: PlanConfig, dayId: string, exId: string, dir: -1 | 1) =>
  mapDay(c, dayId, (d) => {
    const bs = blocks(d.exercises);
    const i = bs.findIndex((b) => b.some((e) => e.id === exId));
    const j = i + dir;
    if (i < 0 || j < 0 || j >= bs.length) return d;
    const copy = bs.slice();
    [copy[i], copy[j]] = [copy[j] as PlanExercise[], copy[i] as PlanExercise[]];
    return { ...d, exercises: copy.flat() };
  });

/** Pairs an exercise with the next single exercise, or dissolves its pair. Never more than two. */
export const toggleSupersetWithNext = (c: PlanConfig, dayId: string, exId: string, uuid: () => string) =>
  mapDay(c, dayId, (d) => {
    const i = d.exercises.findIndex((e) => e.id === exId);
    const e = d.exercises[i];
    if (!e) return d;
    if (e.supersetGroup) return { ...d, exercises: d.exercises.map((x) => (x.supersetGroup === e.supersetGroup ? { ...x, supersetGroup: null } : x)) };
    const next = d.exercises[i + 1];
    if (!next || next.supersetGroup) return d;
    const g = uuid();
    return { ...d, exercises: d.exercises.map((x, k) => (k === i || k === i + 1 ? { ...x, supersetGroup: g } : x)) };
  });

export interface ValidationIssue {
  dayId?: string;
  exerciseId?: string;
  message: string;
}

/** Hard validation: a plan with any of these cannot be saved. */
export function validatePlan(c: PlanConfig, name: string): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!name.trim()) issues.push({ message: 'Adj nevet a tervnek.' });
  if (c.days.length === 0) issues.push({ message: 'A tervben legalább egy edzésnap legyen.' });
  const weekdays = new Set<number>();
  for (const d of c.days) {
    if (!d.label.trim()) issues.push({ dayId: d.id, message: 'Minden napnak legyen neve.' });
    if (c.schedulingMode === 'weekdays') {
      if (d.weekday === null) issues.push({ dayId: d.id, message: `„${d.label}”: válassz napot a héten.` });
      else if (weekdays.has(d.weekday)) issues.push({ dayId: d.id, message: `„${d.label}”: erre a napra már van edzés.` });
      if (d.weekday !== null) weekdays.add(d.weekday);
    }
    if (d.timeLimitMinutes !== null && (d.timeLimitMinutes < 5 || d.timeLimitMinutes > 300)) issues.push({ dayId: d.id, message: `„${d.label}”: az időkeret 5 és 300 perc között legyen.` });
    const groups = new Map<string, number>();
    d.exercises.forEach((e, idx) => {
      const at = (m: string) => issues.push({ dayId: d.id, exerciseId: e.id, message: m });
      if (!Number.isInteger(e.workSets) || e.workSets < 1 || e.workSets > 20) at('A munkasorozatok száma 1 és 20 között legyen.');
      if (!Number.isInteger(e.warmupSets) || e.warmupSets < 0 || e.warmupSets > 10) at('A bemelegítő sorozatok száma 0 és 10 között legyen.');
      if (!Number.isInteger(e.repMin) || e.repMin < 1 || e.repMin > 100) at('A minimum ismétlés 1 és 100 között legyen.');
      if (!Number.isInteger(e.repMax) || e.repMax < e.repMin || e.repMax > 100) at('A maximum ismétlés nem lehet kisebb a minimumnál.');
      if (!Number.isInteger(e.restSeconds) || e.restSeconds < 0 || e.restSeconds > MAX_REST_SECONDS) at('A pihenőidő 0 és 15 perc között legyen.');
      if (e.targetRir !== null && !(RIR_VALUES as readonly string[]).includes(e.targetRir)) at('Érvénytelen RIR-cél.');
      if (e.plannedWeightKg !== null && (e.plannedWeightKg < 0 || e.plannedWeightKg > 1000)) at('Érvénytelen tervezett súly.');
      for (const o of e.setOverrides) {
        if (o.setIndex < 0 || o.setIndex >= e.workSets) at(`A(z) ${o.setIndex + 1}. sorozat felülírása nem létező sorozatra vonatkozik.`);
        const min = o.repMin ?? e.repMin;
        const max = o.repMax ?? e.repMax;
        if (min < 1 || max < min) at(`A(z) ${o.setIndex + 1}. sorozat ismétléstartománya érvénytelen.`);
      }
      if (e.supersetGroup) {
        groups.set(e.supersetGroup, (groups.get(e.supersetGroup) ?? 0) + 1);
        const prev = d.exercises[idx - 1];
        const next = d.exercises[idx + 1];
        if (prev?.supersetGroup !== e.supersetGroup && next?.supersetGroup !== e.supersetGroup) at('A szuperszett párja nem közvetlenül mellette van.');
      }
    });
    for (const [, n] of groups) if (n !== 2) issues.push({ dayId: d.id, message: 'Egy szuperszett pontosan két gyakorlatból áll.' });
  }
  return issues;
}

/** Effective target for one work set: set override > exercise value (ILP-04-03). */
export function effectiveSetTarget(e: PlanExercise, setIndex: number) {
  const o = e.setOverrides.find((x) => x.setIndex === setIndex);
  return { repMin: o?.repMin ?? e.repMin, repMax: o?.repMax ?? e.repMax, targetRir: o?.targetRir ?? e.targetRir, plannedWeightKg: o?.plannedWeightKg ?? e.plannedWeightKg };
}
