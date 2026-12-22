import type { Implement, LoadMode } from '@/domain/exercise/taxonomy';
import type { PlanDay, Rir } from '@/domain/program/types';

/**
 * Active workout draft (ILP-06). Lives ONLY in the device's IndexedDB `active_draft` store and is never
 * synced (spec 4.32: no live cross-device continuation). All functions here are pure: they take the
 * draft and the current time and return a new draft, so every change can be persisted immediately and
 * a restart resumes exactly where the user left off.
 */

export const DRAFT_KEY = 'workout';
export const DRAFT_VERSION = 1;
/** Default rest when nothing else is set; plan defaults may not exceed it (spec 4.25). */
export const DEFAULT_REST = 150;

export interface SetTargets {
  repMin: number | null;
  repMax: number | null;
  targetRir: Rir | null;
  weightKg: number | null;
}

export interface DraftSet {
  id: string;
  setType: 'work' | 'warmup';
  /** Plan target, kept apart from what was actually done. */
  planned: SetTargets;
  /** Actual values. `loadKg` is the value entered for the exercise's load mode (external, added or assist). */
  loadKg: number | null;
  reps: number | null;
  /** Actual RIR; null = not recorded (allowed). */
  rir: Rir | null;
  failed: boolean;
  done: boolean;
  /** Explicit start of the set (start action / rest stop). Unknown = null, never guessed. */
  startedAt: string | null;
  completedAt: string | null;
  /** Rest AFTER this set, recorded only when the next set was explicitly started; null = unknown. */
  restSeconds: number | null;
}

export interface Suggestion {
  kind: string;
  loadKg: number | null;
  reasonHu: string;
  largeJump: boolean;
}

export interface DraftExercise {
  id: string;
  exerciseRef: string;
  nameHu: string;
  implement: Implement;
  unilateral: boolean;
  loadMode: LoadMode;
  /** Exactly two adjacent exercises share a group id. */
  supersetGroup: string | null;
  /** Plan exercise id (for a permanent swap in the plan); null for ad-hoc exercises. */
  planExerciseId: string | null;
  skipped: boolean;
  /** One-off substitution: the plan's original exercise id. */
  substituteOf: string | null;
  restSeconds: number;
  planned: { workSets: number; repMin: number | null; repMax: number | null; targetRir: Rir | null; weightKg: number | null };
  /** Work weight of the last session with this exercise (shown separately, spec 4.4). */
  previousWeightKg: number | null;
  /** Engine proposal for this session; applied only when the user taps it. */
  suggestion: Suggestion | null;
  sets: DraftSet[];
}

export interface ReviewRatings {
  energy: number | null;
  fatigue: number | null;
  sleepQuality: number | null;
  mood: number | null;
  soreness: number | null;
  stress: number | null;
  wellbeing: number | null;
  sleepHours: number | null;
  discomfortNote: string | null;
  notes: string | null;
}

export interface WorkoutDraft {
  id: string;
  version: typeof DRAFT_VERSION;
  source: 'plan' | 'spontaneous';
  title: string;
  programName: string | null;
  planVersionId: string | null;
  /** pro.plan_days row of the planned day (for the occurrence); null for spontaneous workouts. */
  planDayRowId: string | null;
  cycleWeekId: string | null;
  /** Date the planned day was scheduled for (weekday mode); the workout itself is always dated today. */
  scheduledDate: string | null;
  lighterDay: boolean;
  deloadWeek: boolean;
  daySnapshot: PlanDay | null;
  localDate: string;
  timezone: string;
  startedAt: string;
  pausedSeconds: number;
  pausedAt: string | null;
  exercises: DraftExercise[];
  focus: { exerciseId: string; setId: string } | null;
  /** Rest countdown as an absolute deadline, so it stays right after backgrounding or a restart. */
  rest: { afterSetId: string; startedAt: number; deadline: number } | null;
  review: ReviewRatings;
  updatedAt: string;
}

export const emptyReview = (): ReviewRatings => ({ energy: null, fatigue: null, sleepQuality: null, mood: null, soreness: null, stress: null, wellbeing: null, sleepHours: null, discomfortNote: null, notes: null });

export class DraftError extends Error {
  constructor(readonly code: 'confirm_delete_done' | 'not_found', message: string) {
    super(message);
  }
}

const iso = (ms: number) => new Date(ms).toISOString();
const touch = (d: WorkoutDraft, now: number): WorkoutDraft => ({ ...d, updatedAt: iso(now) });

function mapExercise(d: WorkoutDraft, exerciseId: string, f: (e: DraftExercise) => DraftExercise): WorkoutDraft {
  if (!d.exercises.some((e) => e.id === exerciseId)) throw new DraftError('not_found', 'A gyakorlat nem található.');
  return { ...d, exercises: d.exercises.map((e) => (e.id === exerciseId ? f(e) : e)) };
}

function mapSet(d: WorkoutDraft, exerciseId: string, setId: string, f: (s: DraftSet) => DraftSet): WorkoutDraft {
  return mapExercise(d, exerciseId, (e) => {
    if (!e.sets.some((s) => s.id === setId)) throw new DraftError('not_found', 'A sorozat nem található.');
    return { ...e, sets: e.sets.map((s) => (s.id === setId ? f(s) : s)) };
  });
}

/** Warmups first, then work sets — the logging order. */
export const orderedSets = (e: DraftExercise) => [...e.sets.filter((s) => s.setType === 'warmup'), ...e.sets.filter((s) => s.setType === 'work')];

/** Superset partner of an exercise (the other member of its group), if any. */
export function partnerOf(d: WorkoutDraft, e: DraftExercise): DraftExercise | null {
  if (!e.supersetGroup) return null;
  return d.exercises.find((x) => x.id !== e.id && x.supersetGroup === e.supersetGroup && !x.skipped) ?? null;
}

const firstPending = (e: DraftExercise) => (e.skipped ? undefined : orderedSets(e).find((s) => !s.done));

/**
 * Next open set after completing `fromSet` of `fromEx`: alternates within a superset pair, otherwise
 * stays on the exercise until it is finished, then moves to the next exercise in order.
 */
export function nextFocus(d: WorkoutDraft, fromExId: string | null): WorkoutDraft['focus'] {
  const from = d.exercises.find((e) => e.id === fromExId);
  if (from) {
    const partner = partnerOf(d, from);
    if (partner) {
      // Round-robin within the pair: the member with fewer done sets goes next; ties go to the first one.
      const pair = d.exercises.filter((x) => x.id === from.id || x.id === partner.id);
      const open = pair.filter((x) => firstPending(x) !== undefined);
      const pick = open.reduce<DraftExercise | null>((b, x) => (!b || x.sets.filter((s) => s.done).length < b.sets.filter((s) => s.done).length ? x : b), null);
      const set = pick ? firstPending(pick) : undefined;
      if (pick && set) return { exerciseId: pick.id, setId: set.id };
    } else {
      const own = firstPending(from);
      if (own) return { exerciseId: from.id, setId: own.id };
    }
  }
  const start = from ? d.exercises.indexOf(from) + 1 : 0;
  const ordered = [...d.exercises.slice(start), ...d.exercises.slice(0, start)];
  for (const e of ordered) {
    const s = firstPending(e);
    if (s) return { exerciseId: e.id, setId: s.id };
  }
  return null;
}

/** Whether completing a set of this exercise should hand over to the superset partner without rest. */
function handsOverToPartner(d: WorkoutDraft, e: DraftExercise): boolean {
  const partner = partnerOf(d, e);
  if (!partner) return false;
  return partner.sets.filter((s) => s.done).length < e.sets.filter((s) => s.done).length && firstPending(partner) !== undefined;
}

/** Most recently completed set across the workout. */
export function lastCompleted(d: WorkoutDraft): { exercise: DraftExercise; set: DraftSet } | null {
  let best: { exercise: DraftExercise; set: DraftSet } | null = null;
  for (const e of d.exercises) for (const s of e.sets) if (s.done && s.completedAt && (!best || s.completedAt > (best.set.completedAt ?? ''))) best = { exercise: e, set: s };
  return best;
}

/**
 * Tick a set (ILP-06-04): marks it done with its completion time and starts the rest countdown in the
 * same change (one atomic draft write). A rest still running is stopped; its length stays unknown.
 */
export function completeSet(d: WorkoutDraft, exerciseId: string, setId: string, now: number, opts: { autoTimer: boolean }): WorkoutDraft {
  let next = mapSet(d, exerciseId, setId, (s) => ({ ...s, done: true, completedAt: iso(now) }));
  const ex = next.exercises.find((e) => e.id === exerciseId) as DraftExercise;
  const handover = handsOverToPartner(next, ex);
  next = { ...next, rest: !handover && opts.autoTimer && ex.restSeconds > 0 ? { afterSetId: setId, startedAt: now, deadline: now + ex.restSeconds * 1000 } : null };
  next = { ...next, focus: nextFocus(next, exerciseId) };
  return touch(next, now);
}

/** Undo a tick: the set is open again and editable; rest data of the set is cleared. */
export function reopenSet(d: WorkoutDraft, exerciseId: string, setId: string, now: number): WorkoutDraft {
  const next = mapSet(d, exerciseId, setId, (s) => ({ ...s, done: false, completedAt: null, restSeconds: null }));
  return touch({ ...next, rest: next.rest?.afterSetId === setId ? null : next.rest, focus: { exerciseId, setId } }, now);
}

/**
 * Explicit start of the next set ("Stop" on the rest bar or "Kezdés" on the set): the rest after the
 * previously completed set ends now and is recorded; a running countdown stops (spec 4.28).
 */
export function startSet(d: WorkoutDraft, now: number, target: { exerciseId: string; setId: string } | null = d.focus): WorkoutDraft {
  let next: WorkoutDraft = { ...d, rest: null };
  const prev = lastCompleted(d);
  if (prev?.set.completedAt && prev.set.restSeconds === null) {
    const secs = Math.max(0, Math.round((now - Date.parse(prev.set.completedAt)) / 1000));
    next = mapSet(next, prev.exercise.id, prev.set.id, (s) => ({ ...s, restSeconds: secs }));
  }
  if (target) {
    next = mapSet(next, target.exerciseId, target.setId, (s) => (s.done ? s : { ...s, startedAt: iso(now) }));
    next = { ...next, focus: target };
  }
  return touch(next, now);
}

/** Starts a rest countdown manually (auto timer off). */
export function startRest(d: WorkoutDraft, seconds: number, now: number): WorkoutDraft {
  const prev = lastCompleted(d);
  if (!prev || seconds <= 0) return d;
  return touch({ ...d, rest: { afterSetId: prev.set.id, startedAt: now, deadline: now + seconds * 1000 } }, now);
}

/** −15 / +15 s. A deadline pushed to or below now ends the countdown — it never runs below zero. */
export function adjustRest(d: WorkoutDraft, deltaSeconds: number, now: number): WorkoutDraft {
  if (!d.rest) return d;
  const deadline = d.rest.deadline + deltaSeconds * 1000;
  return touch({ ...d, rest: deadline <= now ? null : { ...d.rest, deadline } }, now);
}

/** Remaining whole seconds; null when no countdown is visible (none, or expired → hidden). */
export function restRemaining(d: WorkoutDraft, now: number): number | null {
  if (!d.rest) return null;
  const ms = d.rest.deadline - now;
  return ms > 0 ? Math.ceil(ms / 1000) : null;
}

export function updateSet(d: WorkoutDraft, exerciseId: string, setId: string, patch: Partial<Pick<DraftSet, 'loadKg' | 'reps' | 'rir' | 'failed'>>, now: number): WorkoutDraft {
  return touch(mapSet(d, exerciseId, setId, (s) => ({ ...s, ...patch })), now);
}

/** Copies load, reps and RIR from the previous set of the same type. */
export function copyPreviousSet(d: WorkoutDraft, exerciseId: string, setId: string, now: number): WorkoutDraft {
  const e = d.exercises.find((x) => x.id === exerciseId);
  if (!e) return d;
  const list = orderedSets(e);
  const i = list.findIndex((s) => s.id === setId);
  const prev = list.slice(0, Math.max(0, i)).reverse().find((s) => s.setType === list[i]?.setType);
  if (!prev) return d;
  return updateSet(d, exerciseId, setId, { loadKg: prev.loadKg, reps: prev.reps, rir: prev.rir }, now);
}

export function newSet(id: string, setType: DraftSet['setType'], planned: SetTargets, loadKg: number | null, reps: number | null = null): DraftSet {
  return { id, setType, planned, loadKg, reps, rir: null, failed: false, done: false, startedAt: null, completedAt: null, restSeconds: null };
}

/** Adds a set after the last one of its type, prefilled from it (targets copied, actuals open). */
export function addSet(d: WorkoutDraft, exerciseId: string, setType: DraftSet['setType'], id: string, now: number): WorkoutDraft {
  const next = mapExercise(d, exerciseId, (e) => {
    const last = [...e.sets].reverse().find((s) => s.setType === setType);
    const planned: SetTargets = last?.planned ?? { repMin: e.planned.repMin, repMax: e.planned.repMax, targetRir: e.planned.targetRir, weightKg: e.planned.weightKg };
    return { ...e, skipped: false, sets: [...e.sets, newSet(id, setType, planned, last?.loadKg ?? e.planned.weightKg ?? e.previousWeightKg, last?.reps ?? null)] };
  });
  return touch({ ...next, focus: d.focus ?? { exerciseId, setId: id } }, now);
}

/** Deletes a set. A completed set is protected: it needs an explicit confirmation (spec 4.22). */
export function removeSet(d: WorkoutDraft, exerciseId: string, setId: string, now: number, confirmed = false): WorkoutDraft {
  const e = d.exercises.find((x) => x.id === exerciseId);
  const s = e?.sets.find((x) => x.id === setId);
  if (!e || !s) throw new DraftError('not_found', 'A sorozat nem található.');
  if (s.done && !confirmed) throw new DraftError('confirm_delete_done', 'Teljesített sorozatot csak megerősítés után lehet törölni.');
  let next = mapExercise(d, exerciseId, (x) => ({ ...x, sets: x.sets.filter((y) => y.id !== setId) }));
  if (next.rest?.afterSetId === setId) next = { ...next, rest: null };
  if (next.focus?.setId === setId) next = { ...next, focus: nextFocus(next, exerciseId) };
  return touch(next, now);
}

/** Opens a specific set for logging without starting it. */
export function focusSet(d: WorkoutDraft, exerciseId: string, setId: string, now: number): WorkoutDraft {
  const e = d.exercises.find((x) => x.id === exerciseId);
  if (!e?.sets.some((s) => s.id === setId)) return d;
  return touch({ ...d, focus: { exerciseId, setId } }, now);
}

export function setFocus(d: WorkoutDraft, exerciseId: string, now: number): WorkoutDraft {
  const e = d.exercises.find((x) => x.id === exerciseId);
  if (!e) return d;
  const s = firstPending(e) ?? orderedSets(e).at(-1);
  return touch({ ...d, focus: s ? { exerciseId, setId: s.id } : d.focus }, now);
}

/** Groups exercises into movable blocks so a superset pair always stays together. */
function blocks(list: DraftExercise[]): DraftExercise[][] {
  const out: DraftExercise[][] = [];
  for (const e of list) {
    const last = out.at(-1);
    if (e.supersetGroup && last?.[0]?.supersetGroup === e.supersetGroup) last.push(e);
    else out.push([e]);
  }
  return out;
}

export function moveExercise(d: WorkoutDraft, exerciseId: string, dir: -1 | 1, now: number): WorkoutDraft {
  const bs = blocks(d.exercises);
  const i = bs.findIndex((b) => b.some((e) => e.id === exerciseId));
  const j = i + dir;
  if (i < 0 || j < 0 || j >= bs.length) return d;
  const swapped = [...bs];
  [swapped[i], swapped[j]] = [swapped[j] as DraftExercise[], swapped[i] as DraftExercise[]];
  return touch({ ...d, exercises: swapped.flat() }, now);
}

export function skipExercise(d: WorkoutDraft, exerciseId: string, skipped: boolean, now: number): WorkoutDraft {
  let next = mapExercise(d, exerciseId, (e) => ({ ...e, skipped }));
  if (skipped && next.focus?.exerciseId === exerciseId) next = { ...next, focus: nextFocus(next, exerciseId) };
  if (!skipped && !next.focus) next = { ...next, focus: nextFocus(next, null) };
  return touch(next, now);
}

/** Replaces the exercise for this workout only; done sets of the original are kept only if it had none. */
export function substituteExercise(d: WorkoutDraft, exerciseId: string, replacement: Pick<DraftExercise, 'exerciseRef' | 'nameHu' | 'implement' | 'unilateral' | 'loadMode' | 'previousWeightKg'>, now: number): WorkoutDraft {
  const next = mapExercise(d, exerciseId, (e) => ({
    ...e, ...replacement, substituteOf: e.substituteOf ?? e.exerciseRef, suggestion: null, skipped: false,
    sets: e.sets.filter((s) => s.setType === 'work').map((s) => ({ ...s, loadKg: replacement.previousWeightKg, reps: null, rir: null, failed: false, done: false, startedAt: null, completedAt: null, restSeconds: null, planned: { ...s.planned, weightKg: null } })),
  }));
  return touch({ ...next, focus: nextFocus({ ...next, focus: null }, null) }, now);
}

export function addExercise(d: WorkoutDraft, ex: DraftExercise, now: number): WorkoutDraft {
  const next = { ...d, exercises: [...d.exercises, ex] };
  return touch({ ...next, focus: d.focus ?? nextFocus(next, null) }, now);
}

export function setRestSeconds(d: WorkoutDraft, exerciseId: string, seconds: number, now: number): WorkoutDraft {
  return touch(mapExercise(d, exerciseId, (e) => ({ ...e, restSeconds: Math.max(0, Math.min(900, Math.round(seconds))) })), now);
}

/** Applies the engine suggestion to the open work sets of this workout (the plan is not changed). */
export function applySuggestion(d: WorkoutDraft, exerciseId: string, now: number): WorkoutDraft {
  return touch(mapExercise(d, exerciseId, (e) => (e.suggestion?.loadKg == null ? e : { ...e, sets: e.sets.map((s) => (s.setType === 'work' && !s.done ? { ...s, loadKg: e.suggestion?.loadKg ?? s.loadKg } : s)) })), now);
}

/** Adds suggested warmups in front of the work sets (they are never work volume). */
export function addWarmups(d: WorkoutDraft, exerciseId: string, warmups: { loadKg: number; reps: number }[], ids: string[], now: number): WorkoutDraft {
  const next = mapExercise(d, exerciseId, (e) => ({
    ...e,
    sets: [...warmups.map((w, i) => newSet(ids[i] as string, 'warmup', { repMin: w.reps, repMax: w.reps, targetRir: null, weightKg: w.loadKg }, w.loadKg, w.reps)), ...e.sets],
  }));
  const e = next.exercises.find((x) => x.id === exerciseId) as DraftExercise;
  const focusHere = !d.focus || d.focus.exerciseId === exerciseId;
  const first = firstPending(e);
  return touch({ ...next, focus: focusHere && first ? { exerciseId, setId: first.id } : next.focus }, now);
}

export function pauseWorkout(d: WorkoutDraft, now: number): WorkoutDraft {
  return d.pausedAt ? d : touch({ ...d, pausedAt: iso(now) }, now);
}

export function resumeWorkout(d: WorkoutDraft, now: number): WorkoutDraft {
  if (!d.pausedAt) return d;
  const add = Math.max(0, Math.round((now - Date.parse(d.pausedAt)) / 1000));
  return touch({ ...d, pausedAt: null, pausedSeconds: d.pausedSeconds + add }, now);
}

/** Session elapsed time minus explicit pauses (spec 5.6). */
export function elapsedSeconds(d: Pick<WorkoutDraft, 'startedAt' | 'pausedSeconds' | 'pausedAt'>, now: number): number {
  const end = d.pausedAt ? Date.parse(d.pausedAt) : now;
  return Math.max(0, Math.round((end - Date.parse(d.startedAt)) / 1000) - d.pausedSeconds);
}

export function setReview(d: WorkoutDraft, patch: Partial<ReviewRatings>, now: number): WorkoutDraft {
  return touch({ ...d, review: { ...d.review, ...patch } }, now);
}

/** Work-set progress: done / planned (planned = max of prescription and sets present). */
export function progress(d: WorkoutDraft): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const e of d.exercises) {
    if (e.skipped) continue;
    const work = e.sets.filter((s) => s.setType === 'work');
    done += work.filter((s) => s.done).length;
    total += Math.max(work.length, e.planned.workSets);
  }
  return { done, total };
}
