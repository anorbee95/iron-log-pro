import { buildCatalog } from '@/domain/exercise/catalog';
import { SEED_EXERCISES } from '@/domain/exercise/seed';
import { makeStore } from '@/test/idb';
import { checkPlan, applyShortening, proposeShortening } from './check';
import { addExercise, blocks, duplicateDay, duplicateExercise, effectiveSetTarget, moveExercise, newDay, newExercise, removeExercise, toggleSupersetWithNext, updateExercise, validatePlan } from './edit';
import { estimateDaySeconds, weeklyDirectSets, weeklyIndirectSets } from './estimate';
import { activateProgram, configOf, createProgram, duplicateProgram, saveVersion, skipDay, undoLastSave, versionsOf } from './repository';
import { isoWeekday, nextWorkout } from './schedule';
import { emptyPlan, upperLowerTemplate } from './template';
import type { PlanConfig } from './types';
import { buildGeneratorContext } from '@/domain/profile/generator-context';

let n = 0;
const uuid = () => `00000000-0000-4000-9000-${String(++n).padStart(12, '0')}`;
const lookup = (ref: string) => SEED_EXERCISES.find((e) => e.id === ref);
const catalog = buildCatalog([], []);

function twoExercises(): PlanConfig {
  let c = emptyPlan(uuid);
  const dayId = c.days[0]!.id;
  c = addExercise(c, dayId, newExercise(uuid, 'db_bench_press'));
  c = addExercise(c, dayId, newExercise(uuid, 'one_arm_db_row'));
  c = addExercise(c, dayId, newExercise(uuid, 'db_curl'));
  return c;
}

describe('plan editing', () => {
  it('validates sets, reps, rest and per-set overrides', () => {
    const c = twoExercises();
    expect(validatePlan(c, 'Terv')).toEqual([]);
    const day = c.days[0]!;
    const ex = day.exercises[0]!;
    expect(validatePlan(updateExercise(c, day.id, ex.id, { repMin: 10, repMax: 8 }), 'Terv').map((i) => i.message)).toContain('A maximum ismétlés nem lehet kisebb a minimumnál.');
    expect(validatePlan(updateExercise(c, day.id, ex.id, { restSeconds: 901 }), 'Terv')).toHaveLength(1);
    expect(validatePlan(updateExercise(c, day.id, ex.id, { setOverrides: [{ setIndex: 5 }] }), 'Terv')).toHaveLength(1);
    expect(validatePlan(c, '  ')).toHaveLength(1);
  });

  it('defaults rest to 2:30 and lets a set override win over the exercise target', () => {
    const e = newExercise(uuid, 'db_curl', { setOverrides: [{ setIndex: 2, repMin: 6, repMax: 8, targetRir: '1' }] });
    expect(e.restSeconds).toBe(150);
    expect(effectiveSetTarget(e, 0)).toMatchObject({ repMin: 8, repMax: 12, targetRir: '2' });
    expect(effectiveSetTarget(e, 2)).toMatchObject({ repMin: 6, repMax: 8, targetRir: '1' });
  });

  it('supersets are exactly two adjacent exercises and move as one block', () => {
    let c = twoExercises();
    const d = c.days[0]!;
    const [a, b, x] = d.exercises;
    c = toggleSupersetWithNext(c, d.id, a!.id, uuid);
    expect(blocks(c.days[0]!.exercises).map((bl) => bl.length)).toEqual([2, 1]);
    expect(toggleSupersetWithNext(c, d.id, b!.id, uuid)).toEqual({ ...c, days: [{ ...c.days[0]!, exercises: c.days[0]!.exercises.map((e) => ({ ...e, supersetGroup: null })) }] });
    const moved = moveExercise(c, d.id, x!.id, -1);
    expect(moved.days[0]!.exercises.map((e) => e.exerciseRef)).toEqual(['db_curl', 'db_bench_press', 'one_arm_db_row']);
    expect(validatePlan(moved, 'T')).toEqual([]);
    const dup = duplicateExercise(c, d.id, a!.id, uuid);
    expect(dup.days[0]!.exercises.map((e) => e.exerciseRef)).toEqual(['db_bench_press', 'one_arm_db_row', 'db_bench_press', 'db_curl']);
    const removed = removeExercise(c, d.id, a!.id);
    expect(removed.days[0]!.exercises.every((e) => e.supersetGroup === null)).toBe(true);
  });

  it('duplicating a day gives fresh ids and keeps pairs', () => {
    let c = twoExercises();
    const d = c.days[0]!;
    c = toggleSupersetWithNext(c, d.id, d.exercises[0]!.id, uuid);
    const dup = duplicateDay(c, d.id, uuid);
    expect(dup.days).toHaveLength(2);
    const [orig, copy] = dup.days;
    expect(copy!.id).not.toBe(orig!.id);
    expect(copy!.exercises[0]!.supersetGroup).not.toBe(orig!.exercises[0]!.supersetGroup);
    expect(copy!.exercises[0]!.supersetGroup).toBe(copy!.exercises[1]!.supersetGroup);
    expect(validatePlan(dup, 'T')).toEqual([]);
  });

  it('weekday scheduling requires unique weekdays', () => {
    const c: PlanConfig = { ...twoExercises(), schedulingMode: 'weekdays' };
    expect(validatePlan(c, 'T').some((i) => i.message.includes('válassz napot'))).toBe(true);
    const two = { ...c, days: [{ ...c.days[0]!, weekday: 1 }, { ...newDay(uuid, 'B'), weekday: 1 }] };
    expect(validatePlan(two, 'T').some((i) => i.message.includes('már van edzés'))).toBe(true);
  });
});

describe('template', () => {
  it('Upper/Lower uses only catalog exercises and is valid', () => {
    const t = upperLowerTemplate(uuid);
    expect(t.days.map((d) => d.label)).toEqual(['Felsőtest A', 'Alsótest A', 'Felsőtest B', 'Alsótest B']);
    for (const d of t.days) for (const e of d.exercises) expect(lookup(e.exerciseRef), e.exerciseRef).toBeDefined();
    expect(validatePlan(t, 'Upper/Lower')).toEqual([]);
  });
});

describe('estimate and volume', () => {
  it('estimates time without a final rest and counts direct and indirect sets separately', () => {
    const day = newDay(uuid, 'X', { exercises: [newExercise(uuid, 'db_bench_press', { workSets: 3, warmupSets: 2, repMin: 8, repMax: 12, restSeconds: 120 })] });
    // 2 warm-ups × 100 s + 3 × (10 + 3.5×10) + 2 rests × 120 = 200 + 135 + 240
    expect(estimateDaySeconds(day)).toBe(575);
    const c: PlanConfig = { schemaVersion: 1, schedulingMode: 'sequence', days: [day] };
    expect(weeklyDirectSets(c, lookup).get('chest')).toBe(3);
    expect(weeklyDirectSets(c, lookup).get('triceps')).toBeUndefined();
    expect(weeklyIndirectSets(c, lookup).get('triceps')).toBe(1.5);
  });
});

describe('plan check', () => {
  const t = upperLowerTemplate(uuid);
  it('flags incompatible exercises, time overruns, avoided patterns and volume gaps without changing the plan', () => {
    const before = JSON.stringify(t);
    const issues = checkPlan(t, { catalog, caps: new Set(['dumbbells', 'bench']), priorities: [{ muscle_id: 'side_delts', priority: 3, target_min_sets: 12, target_max_sets: null }], preferredMinutes: 45, avoidPatterns: ['hinge'] });
    const codes = new Set(issues.map((i) => i.code));
    expect(codes).toEqual(new Set(['incompatible', 'over_time', 'avoided_pattern', 'volume_low', 'frequency_low']));
    expect(JSON.stringify(t)).toBe(before);
  });

  it('proposes a shortening preview that only applies when asked', () => {
    const day = t.days[0]!;
    const p = proposeShortening(t, day.id, 45);
    expect(p).not.toBeNull();
    expect(p!.afterMinutes).toBeLessThan(p!.beforeMinutes);
    expect(p!.changes.every((c) => c.to >= 2 && c.to === c.from - 1)).toBe(true);
    expect(t.days[0]!.exercises[1]!.workSets).toBe(3);
    const applied = applyShortening(t, p!);
    expect(applied.days[0]!.exercises.some((e) => e.workSets === 2)).toBe(true);
    expect(proposeShortening(t, day.id, 500)).toBeNull();
  });
});

describe('scheduling', () => {
  const t = upperLowerTemplate(uuid);
  it('sequence mode: next day follows the last resolved one; a skip resolves without completing', () => {
    expect(nextWorkout(t, [], '2026-12-21')?.day.label).toBe('Felsőtest A');
    const r = [{ ordinal: 0, state: 'completed' as const, date: '2026-12-21', resolvedAt: '2026-12-21T10:00:00Z' }, { ordinal: 1, state: 'skipped' as const, date: '2026-12-22', resolvedAt: '2026-12-22T10:00:00Z' }];
    expect(nextWorkout(t, r, '2026-12-23')?.day.label).toBe('Felsőtest B');
  });

  it('weekday mode: today or the next planned weekday not yet resolved', () => {
    const w: PlanConfig = { ...t, schedulingMode: 'weekdays', days: t.days.map((d, i) => ({ ...d, weekday: [1, 2, 4, 5][i] ?? null })) };
    expect(isoWeekday('2026-12-21')).toBe(1);
    expect(nextWorkout(w, [], '2026-12-21')).toMatchObject({ date: '2026-12-21' });
    expect(nextWorkout(w, [{ ordinal: 0, state: 'skipped', date: '2026-12-21', resolvedAt: 'x' }], '2026-12-21')).toMatchObject({ date: '2026-12-22' });
    expect(nextWorkout(w, [], '2026-12-23')).toMatchObject({ date: '2026-12-24' });
  });
});

describe('persistence and versions', () => {
  it('each save is a new immutable version; older versions are untouched; undo restores', async () => {
    const { store } = await makeStore();
    const created = await createProgram(store, 'Upper/Lower', upperLowerTemplate(uuid), 'template', lookup, uuid);
    expect(created.version.version).toBe(1);
    const v1Before = JSON.stringify(await store.get('program_versions', created.version.id));
    const edited = updateExercise(created.config, created.config.days[0]!.id, created.config.days[0]!.exercises[0]!.id, { workSets: 5 });
    const v2 = await saveVersion(store, created.program, edited, lookup, uuid, 'Módosítás');
    expect(v2.version.version).toBe(2);
    expect(JSON.stringify(await store.get('program_versions', created.version.id))).toBe(v1Before);
    const days = await store.list('plan_days');
    expect(days.filter((d) => d.version_id === v2.version.id)).toHaveLength(4);
    expect(new Set(days.map((d) => d.id)).size).toBe(8);
    const undone = await undoLastSave(store, v2.program, lookup, uuid);
    expect(undone?.version.version).toBe(3);
    expect(configOf(undone!.version).days[0]!.exercises[0]!.workSets).toBe(3);
    expect((await versionsOf(store, created.program.id)).map((v) => v.version)).toEqual([3, 2, 1]);
  });

  it('only one active program; duplicates get new ids', async () => {
    const { store } = await makeStore();
    const a = await createProgram(store, 'A', emptyPlan(uuid), 'manual', lookup, uuid);
    const b = await duplicateProgram(store, a.program, a.config, lookup, uuid);
    expect(b.program.id).not.toBe(a.program.id);
    expect(b.program.name).toBe('A (másolat)');
    expect(b.config.days[0]!.id).not.toBe(a.config.days[0]!.id);
    await activateProgram(store, a.program.id);
    await activateProgram(store, b.program.id);
    const progs = await store.list('programs');
    expect(progs.filter((p) => p.status === 'active').map((p) => p.id)).toEqual([b.program.id]);
    const outbox = await store.db.getAll('outbox');
    const lastTwo = outbox.slice(-2).map((o) => (o.record as { status: string }).status);
    expect(lastTwo).toEqual(['draft', 'active']);
  });

  it('skip creates a resolved, not completed occurrence', async () => {
    const { store } = await makeStore();
    const a = await createProgram(store, 'A', emptyPlan(uuid), 'manual', lookup, uuid);
    const [day] = (await store.list('plan_days')).filter((d) => d.version_id === a.version.id);
    const occ = await skipDay(store, day!, '2026-12-21');
    expect(occ).toMatchObject({ state: 'skipped', session_id: null, cycle_week_id: null });
  });
});

describe('generator context', () => {
  it('passes limitations and priorities to the generator; everything optional', () => {
    expect(buildGeneratorContext(null, [], 2026)).toMatchObject({ goal: null, age: null, avoidPatterns: [], priorities: [] });
    const ctx = buildGeneratorContext({ goal: 'strength', birth_year: 1990, avoid_patterns: ['hinge'], limitations: 'Térd kímélése', preferred_minutes: 60, experience: 'intermediate' } as never,
      [{ muscle_id: 'side_delts', priority: 3, target_min_sets: 12, target_max_sets: 20 } as never, { muscle_id: 'calves', priority: 0 } as never], 2026);
    expect(ctx).toMatchObject({ goal: 'strength', age: 36, avoidPatterns: ['hinge'], limitationsNote: 'Térd kímélése', preferredMinutes: 60 });
    expect(ctx.priorities).toEqual([{ muscle: 'side_delts', priority: 3, minSets: 12, maxSets: 20 }]);
  });
});
