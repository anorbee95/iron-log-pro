import { MemoryRemote } from '@/data/sync/memory-remote';
import { SyncEngine } from '@/data/sync/engine';
import type { SessionsRow } from '@/data/schema/types.gen';
import type { CatalogExercise } from '@/domain/exercise/taxonomy';
import type { PlanDay, PlanExercise } from '@/domain/program/types';
import { PRESETS } from '@/engine/method';
import type { LoggedSet } from '@/engine/types';
import { makeStore, OWNER } from '@/test/idb';
import { startWorkout, type BuildContext } from './build';
import {
  addSet, adjustRest, completeSet, DRAFT_KEY, DraftError, elapsedSeconds, moveExercise, orderedSets, pauseWorkout, progress, removeSet, reopenSet,
  restRemaining, resumeWorkout, startSet, updateSet, type WorkoutDraft,
} from './draft';
import { canEditSession, missingWorkSets, recomputeState, sessionRecords, sessionState } from './finish';
import { summarizeSession } from './summary';
import { defaultWarmupCount, suggestWarmups } from './warmup';
import { toLoggedSets } from './logged';
import { toLocalDate } from '@/lib/format';

const T0 = Date.parse('2026-12-21T16:00:00Z');
const BAR_LOADS = Array.from({ length: 81 }, (_, i) => 20 + i * 2.5); // 20 … 220 kg in 2,5 kg steps

const ex = (id: string, over: Partial<CatalogExercise> = {}): CatalogExercise => ({
  id, nameHu: id, primaryMuscle: 'chest', secondaryMuscles: [], pattern: 'horizontal_push', requires: ['barbell'], difficulty: 3, loadMode: 'external',
  implement: 'barbell', unilateral: false, variantGroup: null, instructions: '', commonErrors: '', videoUrl: null, source: 'seed', ...over,
} as CatalogExercise);
const CATALOG = new Map([
  ['bench', ex('bench')],
  ['row', ex('row', { pattern: 'horizontal_pull', primaryMuscle: 'lats' as CatalogExercise['primaryMuscle'] })],
  ['curl', ex('curl', { pattern: 'elbow_flexion' as CatalogExercise['pattern'], implement: 'dumbbell', requires: ['dumbbells'] })],
  ['pullup', ex('pullup', { loadMode: 'bodyweight', implement: 'bodyweight', requires: ['pullup_bar'] })],
]);

let n = 0;
const uuid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
const ctx = (history: Map<string, LoggedSet[]> = new Map(), now = T0): BuildContext => ({
  lookup: (r) => CATALOG.get(r), achievableFor: (e) => (e.implement === 'barbell' ? BAR_LOADS : e.implement === 'dumbbell' ? [5, 7.5, 10, 12.5, 15] : []),
  history, method: PRESETS.hypertrophy.config, uuid, now, localDate: toLocalDate(new Date(now)), timezone: 'Europe/Budapest',
});
const pe = (exerciseRef: string, over: Partial<PlanExercise> = {}): PlanExercise => ({
  id: uuid(), exerciseRef, supersetGroup: null, workSets: 3, warmupSets: 0, repMin: 8, repMax: 12, targetRir: '2', restSeconds: 120, plannedWeightKg: null, notes: '', setOverrides: [], ...over,
});
const day = (exercises: PlanExercise[]): PlanDay => ({ id: uuid(), label: 'Felsőtest A', weekday: null, timeLimitMinutes: null, exercises });
const planStart = (d: PlanDay, history?: Map<string, LoggedSet[]>, extra: Partial<Parameters<typeof startWorkout>[1]> = {}) =>
  startWorkout(ctx(history), { source: 'plan', title: d.label, programName: 'Upper/Lower', planVersionId: uuid(), planDayRowId: uuid(), scheduledDate: null, day: d, week: null, lighterDay: false, ...extra });
const logged = (date: string, sessionId: string, loads: number[], reps = 12, rir: LoggedSet['rir'] = '2'): LoggedSet[] =>
  loads.map((kg) => ({ sessionId, date, exerciseRef: 'bench', setType: 'work', status: 'done', loadKg: kg, addedKg: null, assistKg: null, reps, rir, failed: false, targetRepMin: 8, targetRepMax: 12, targetRir: '2', deload: false }));
const workOf = (d: WorkoutDraft, i = 0) => d.exercises[i]!.sets.filter((s) => s.setType === 'work');

describe('ILP-06-01 one-tap start', () => {
  it('builds a ready draft: targets and actuals apart, previous work weight shown separately', () => {
    const history = new Map([['bench', logged('2026-12-17', 's1', [70, 70, 70], 10)]]);
    const d = planStart(day([pe('bench', { plannedWeightKg: 72.5 })]), history);
    const s = workOf(d)[0]!;
    expect(d.exercises[0]!.previousWeightKg).toBe(70);
    expect(s.planned).toEqual({ repMin: 8, repMax: 12, targetRir: '2', weightKg: 72.5 });
    expect(s).toMatchObject({ loadKg: 72.5, reps: null, rir: null, done: false });
    expect(d.focus).toEqual({ exerciseId: d.exercises[0]!.id, setId: s.id });
    expect(d.localDate).toBe('2026-12-21');
  });

  it('without a planned weight the previous work weight is prefilled, and a met prescription yields a suggestion', () => {
    const history = new Map([['bench', logged('2026-12-17', 's1', [70, 70, 70], 12, '2')]]);
    const d = planStart(day([pe('bench')]), history);
    expect(workOf(d)[0]!.loadKg).toBe(70);
    expect(d.exercises[0]!.suggestion).toMatchObject({ kind: 'progression.increase', loadKg: 72.5 });
    expect(workOf(d)[0]!.loadKg).toBe(70); // not applied without the user's tap
  });

  it('spontaneous start works with an empty day', () => {
    const d = startWorkout(ctx(), { source: 'spontaneous', title: 'Spontán edzés', programName: null, planVersionId: null, planDayRowId: null, scheduledDate: null, day: null, week: null, lighterDay: false });
    expect(d).toMatchObject({ source: 'spontaneous', exercises: [], focus: null });
    expect(sessionState(d)).toBe('spontaneous');
  });

  it('lighter day / deload week reduce sets and load to achievable weights, no progression suggestion', () => {
    const d = planStart(day([pe('bench', { workSets: 4, plannedWeightKg: 100 })]), undefined, { lighterDay: true });
    expect(workOf(d)).toHaveLength(2);
    expect(workOf(d)[0]!.loadKg).toBe(90);
    expect(d.exercises[0]!.suggestion).toBeNull();
    const w = planStart(day([pe('bench', { workSets: 4, plannedWeightKg: 100 })]), undefined, { week: { id: 'w', phase: 'deload', targetRir: '4', volumeFactor: 0.5, loadFactor: 0.85 } });
    expect(workOf(w)).toHaveLength(2);
    expect(workOf(w)[0]!.loadKg).toBe(85);
    expect(workOf(w)[0]!.planned.targetRir).toBe('4');
  });
});

describe('ILP-06-02 warmups', () => {
  it('suggests achievable loads below the work weight, exercise-specific count', () => {
    expect(suggestWarmups(100, 3, BAR_LOADS)).toEqual([{ loadKg: 40, reps: 8 }, { loadKg: 60, reps: 5 }, { loadKg: 80, reps: 2 }]);
    expect(suggestWarmups(100, 4, BAR_LOADS)[0]).toEqual({ loadKg: 20, reps: 10 });
    expect(suggestWarmups(23, 3, BAR_LOADS)).toEqual([{ loadKg: 20, reps: 8 }]);
    expect(defaultWarmupCount('barbell', 'squat', 100)).toBe(3);
    expect(defaultWarmupCount('dumbbell', 'elbow_flexion' as never, 10)).toBe(0);
    expect(defaultWarmupCount('bodyweight', 'vertical_pull', 0)).toBe(0);
  });

  it('warmups are logged first, never count as work volume, and can be skipped without a partial workout', () => {
    let d = planStart(day([pe('bench', { workSets: 1, warmupSets: 2, plannedWeightKg: 100 })]));
    const e = d.exercises[0]!;
    expect(orderedSets(e).map((s) => s.setType)).toEqual(['warmup', 'warmup', 'work']);
    expect(d.focus?.setId).toBe(orderedSets(e)[0]!.id);
    d = updateSet(d, e.id, orderedSets(e)[0]!.id, { loadKg: 45 }, T0);
    expect(progress(d)).toEqual({ done: 0, total: 1 });
    d = completeSet(d, e.id, workOf(d)[0]!.id, T0, { autoTimer: true });
    expect(missingWorkSets(d)).toBe(0);
    expect(sessionState(d)).toBe('complete');
    const sets = sessionRecords(d, T0 + 60_000).filter((i) => i.table === 'session_sets').map((i) => i.data as { set_type: string; status: string });
    expect(sets).toEqual([{ ...sets[0], set_type: 'warmup', status: 'skipped' }, { ...sets[1], set_type: 'warmup', status: 'skipped' }, { ...sets[2], set_type: 'work', status: 'done' }]);
  });
});

describe('ILP-06-03/04 focus and rapid logging', () => {
  it('ticking saves the set and starts the rest in the same change; focus moves to the next set', () => {
    let d = planStart(day([pe('bench', { workSets: 2 }), pe('row')]));
    const [s1, s2] = workOf(d);
    d = updateSet(d, d.exercises[0]!.id, s1!.id, { loadKg: 60, reps: 10 }, T0);
    d = completeSet(d, d.exercises[0]!.id, s1!.id, T0 + 1000, { autoTimer: true });
    expect(workOf(d)[0]).toMatchObject({ done: true, completedAt: new Date(T0 + 1000).toISOString(), rir: null });
    expect(d.rest).toEqual({ afterSetId: s1!.id, startedAt: T0 + 1000, deadline: T0 + 121_000 });
    expect(d.focus?.setId).toBe(s2!.id);
    d = completeSet(d, d.exercises[0]!.id, s2!.id, T0 + 200_000, { autoTimer: true });
    expect(d.focus?.exerciseId).toBe(d.exercises[1]!.id);
  });

  it('a superset alternates A → B → A, rests only after B, and moves as one block', () => {
    let d = planStart(day([pe('bench', { workSets: 2, supersetGroup: 'g' }), pe('row', { workSets: 2, supersetGroup: 'g' }), pe('curl')]));
    const [a, b] = d.exercises;
    d = completeSet(d, a!.id, workOf(d, 0)[0]!.id, T0, { autoTimer: true });
    expect(d.rest).toBeNull();
    expect(d.focus?.exerciseId).toBe(b!.id);
    d = completeSet(d, b!.id, workOf(d, 1)[0]!.id, T0 + 30_000, { autoTimer: true });
    expect(d.rest?.afterSetId).toBe(workOf(d, 1)[0]!.id);
    expect(d.focus).toEqual({ exerciseId: a!.id, setId: workOf(d, 0)[1]!.id });
    const moved = moveExercise(d, d.exercises[2]!.id, -1, T0);
    expect(moved.exercises.map((e) => e.exerciseRef)).toEqual(['curl', 'bench', 'row']);
    expect(moveExercise(d, b!.id, 1, T0).exercises.map((e) => e.exerciseRef)).toEqual(['curl', 'bench', 'row']);
  });

  it('a done set is delete-protected, can be corrected or reopened at once; RIR can stay empty', () => {
    let d = planStart(day([pe('bench', { workSets: 2 })]));
    const e = d.exercises[0]!;
    const s = workOf(d)[0]!;
    d = completeSet(d, e.id, s.id, T0, { autoTimer: true });
    expect(() => removeSet(d, e.id, s.id, T0)).toThrow(DraftError);
    d = updateSet(d, e.id, s.id, { reps: 9 }, T0 + 1);
    expect(workOf(d)[0]).toMatchObject({ done: true, reps: 9, rir: null });
    expect(reopenSet(d, e.id, s.id, T0 + 2).rest).toBeNull();
    d = removeSet(d, e.id, s.id, T0 + 3, true);
    expect(workOf(d)).toHaveLength(1);
    d = addSet(d, e.id, 'work', uuid(), T0 + 4);
    expect(workOf(d)).toHaveLength(2);
  });
});

describe('ILP-06-05/06 rest timer and real times', () => {
  const ticked = () => {
    const d = planStart(day([pe('bench', { workSets: 3, restSeconds: 150 })]));
    return completeSet(d, d.exercises[0]!.id, workOf(d)[0]!.id, T0, { autoTimer: true });
  };

  it('counts down from a deadline (right after backgrounding), hides at expiry and never runs below zero', () => {
    const d = ticked();
    expect(restRemaining(d, T0)).toBe(150);
    expect(restRemaining(d, T0 + 100_000)).toBe(50); // e.g. back from the background 100 s later
    expect(restRemaining(d, T0 + 150_000)).toBeNull();
    expect(restRemaining(adjustRest(d, 15, T0), T0 + 160_000)).toBe(5);
    expect(adjustRest(d, -15, T0 + 140_000).rest).toBeNull();
  });

  it('an early start stops the timer and logs the real 90 s rest; without a start the rest stays unknown', () => {
    let d = startSet(ticked(), T0 + 90_000);
    expect(d.rest).toBeNull();
    expect(workOf(d)[0]!.restSeconds).toBe(90);
    expect(workOf(d)[1]!.startedAt).toBe(new Date(T0 + 90_000).toISOString());
    d = completeSet(d, d.exercises[0]!.id, workOf(d)[1]!.id, T0 + 120_000, { autoTimer: true });
    d = completeSet(d, d.exercises[0]!.id, workOf(d)[2]!.id, T0 + 400_000, { autoTimer: true });
    expect(workOf(d)[1]!.restSeconds).toBeNull();
  });

  it('auto timer off: no countdown after a tick', () => {
    const d = planStart(day([pe('bench')]));
    expect(completeSet(d, d.exercises[0]!.id, workOf(d)[0]!.id, T0, { autoTimer: false }).rest).toBeNull();
  });

  it('workout time is elapsed minus explicit pauses', () => {
    let d = planStart(day([pe('bench')]));
    d = pauseWorkout(d, T0 + 600_000);
    expect(elapsedSeconds(d, T0 + 900_000)).toBe(600);
    d = resumeWorkout(d, T0 + 900_000);
    expect(elapsedSeconds(d, T0 + 1_200_000)).toBe(900);
  });
});

describe('ILP-06-07 local draft and single upload', () => {
  it('the draft survives a reopen, is never queued for sync, and finishing stores the workout once', async () => {
    const { store, clock } = await makeStore({ start: T0 });
    let d = planStart(day([pe('bench', { workSets: 2, plannedWeightKg: 60 })]));
    d = completeSet(d, d.exercises[0]!.id, workOf(d)[0]!.id, T0, { autoTimer: true });
    await store.saveDraft(DRAFT_KEY, 'workout', d);
    expect(await store.pendingCount()).toBe(0);
    expect(await store.getDraft<WorkoutDraft>(DRAFT_KEY)).toEqual(d);

    clock.advance(1_000_000);
    const items = sessionRecords(d, clock.now());
    await store.putBatch(items, { deleteDraft: DRAFT_KEY });
    expect(await store.getDraft(DRAFT_KEY)).toBeUndefined();
    // A retry of the same finish (e.g. after a crash report) reuses the same ids.
    await store.putBatch(sessionRecords(d, clock.now()));
    const remote = new MemoryRemote(OWNER);
    await new SyncEngine(store, remote, { schedule: () => () => {} }).syncNow();
    const sessions = [...remote.rows.values()].filter((r) => (r as SessionsRow).started_at !== undefined && 'paused_seconds' in r);
    expect(sessions).toHaveLength(1);
    expect(sessions[0]).toMatchObject({ id: d.id, state: 'partial', local_date: '2026-12-21' });
  });
});

describe('ILP-06-08 finish, summary and same-day edit', () => {
  it('missing sets make the workout partial and are stored as skipped, never as done', () => {
    let d = planStart(day([pe('bench', { workSets: 3, plannedWeightKg: 60 })]));
    d = completeSet(d, d.exercises[0]!.id, workOf(d)[0]!.id, T0, { autoTimer: true });
    expect(missingWorkSets(d)).toBe(2);
    const items = sessionRecords(d, T0 + 1000);
    expect(items.map((i) => i.table)).toEqual(['scheduled_occurrences', 'sessions', 'session_exercises', 'session_sets', 'session_sets', 'session_sets']);
    expect(items.filter((i) => i.table === 'session_sets').map((i) => (i.data as { status: string }).status)).toEqual(['done', 'skipped', 'skipped']);
    expect((items[1]!.data as { state: string }).state).toBe('partial');
  });

  it('only same-day edits; no backdating', () => {
    const s = { local_date: '2026-12-21', timezone: 'Europe/Budapest' };
    expect(canEditSession(s, new Date('2026-12-21T22:30:00Z'))).toBe(true); // 23:30 Budapest
    expect(canEditSession(s, new Date('2026-12-21T23:30:00Z'))).toBe(false); // already 22nd locally
  });

  it('summary: first session is never a record; a heavier later set is; recompute keeps partial honest', async () => {
    const { store } = await makeStore({ start: T0 });
    const finishOne = async (kg: number, t: number, sets = 2) => {
      let d = startWorkout(ctx(new Map(), t), { source: 'plan', title: 'A', programName: 'P', planVersionId: null, planDayRowId: null, scheduledDate: null, day: day([pe('bench', { workSets: 2, plannedWeightKg: kg })]), week: null, lighterDay: false });
      for (let i = 0; i < sets; i++) d = updateSet(completeSet(d, d.exercises[0]!.id, workOf(d)[i]!.id, t + i * 1000, { autoTimer: true }), d.exercises[0]!.id, workOf(d)[i]!.id, { reps: 10 }, t + i * 1000);
      await store.putBatch(sessionRecords(d, t + 3_600_000));
      return d.id;
    };
    const first = await finishOne(60, T0);
    const second = await finishOne(65, T0 + 3 * 86_400_000, 1);
    const [sessions, exs, sets] = [await store.list('sessions'), await store.list('session_exercises'), await store.list('session_sets')];
    const history = toLoggedSets(sessions, exs, sets);
    const sum = (id: string) => summarizeSession({ session: sessions.find((s) => s.id === id)!, exercises: exs, sets, history, method: PRESETS.hypertrophy.config, achievableFor: () => BAR_LOADS });
    expect(sum(first).exercises[0]!.records).toEqual([]);
    const s2 = sum(second);
    expect(s2.exercises[0]!.records).toEqual(['weight']);
    expect(s2.exercises[0]!.previousBest).toMatchObject({ loadKg: 60, reps: 10 });
    expect(s2).toMatchObject({ workSets: 1, missingWorkSets: 1, volumeKg: 650, restUnknownCount: 0 });
    const s2row = sessions.find((s) => s.id === second)!;
    expect(s2row.state).toBe('partial');
    expect(recomputeState(s2row, exs, sets)).toBe('partial');
    expect(s2row.local_date).toBe('2026-12-24');
  });
});
