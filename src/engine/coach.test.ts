import type { ProgramsRow, SessionReviewsRow } from '@/data/schema/types.gen';
import { acceptAdvice, acceptedHistory, canUndo, decideAdvice, undoAdvice, visibleAdvice } from '@/domain/coach/lifecycle';
import { buildCatalog, type CatalogEntry } from '@/domain/exercise/catalog';
import type { Requirement } from '@/domain/exercise/taxonomy';
import { createProgram, configOf, versionsOf } from '@/domain/program/repository';
import type { PlanConfig, PlanExercise } from '@/domain/program/types';
import type { Dataset, StatExercise, StatSession } from '@/domain/stats/dataset';
import type { MuscleRow } from '@/domain/stats/muscles';
import { makeStore } from '@/test/idb';
import { applyPatch, consistentOrder, generateAdvice, nextSetHint, simulatePlan, simulationDiff, type CoachInput } from './coach';
import { PRESETS } from './method';
import type { LoggedSet } from './types';

const entries = buildCatalog([], []);
const byId = new Map(entries.map((e) => [e.id, e]));
const CAPS = new Set<Requirement>(['barbell', 'bench', 'rack', 'dumbbells', 'pullup_bar']);
const BAR = Array.from({ length: 81 }, (_, i) => 20 + i * 2.5);
let n = 0;
const uid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
const pe = (ref: string, over: Partial<PlanExercise> = {}): PlanExercise => ({ id: uid(), exerciseRef: ref, supersetGroup: null, workSets: 3, warmupSets: 0, repMin: 8, repMax: 12, targetRir: '2', restSeconds: 120, plannedWeightKg: 70, notes: '', setOverrides: [], ...over });
const plan = (exs: PlanExercise[], over: Partial<PlanConfig['days'][number]> = {}): PlanConfig => ({ schemaVersion: 1, schedulingMode: 'sequence', days: [{ id: 'd1', label: 'Felsőtest A', weekday: null, timeLimitMinutes: null, exercises: exs, ...over }] });
const logged = (date: string, sid: string, kg: number, reps = 12, rir: LoggedSet['rir'] = '2'): LoggedSet[] =>
  [0, 1, 2].map(() => ({ sessionId: sid, date, exerciseRef: 'barbell_bench_press', setType: 'work', status: 'done', loadKg: kg, addedKg: null, assistKg: null, reps, rir, failed: false, targetRepMin: 8, targetRepMax: 12, targetRir: '2', deload: false }));
const stat = (date: string, refs: string[], over: Partial<StatSession> = {}): StatSession => ({
  id: `s-${date}-${++n}`, date, title: 'Felsőtest A', state: 'complete', spontaneous: false, startedAt: `${date}T16:00:00Z`, durationSeconds: 3600, timeLimitMinutes: null, planVersionId: null,
  exercises: refs.map((r): StatExercise => ({ id: uid(), exerciseRef: r, nameHu: r, loadMode: 'external', entry: byId.get(r), sets: [{ id: uid(), index: 0, setType: 'work', done: true, failed: false, loadKg: 60, reps: 10, rir: 2, rirLowerBound: false, restSeconds: null }] })), ...over,
});
const input = (over: Partial<CoachInput> = {}): CoachInput => ({
  today: '2026-12-21', plan: null, lookup: (r) => byId.get(r), entries, caps: CAPS, achievableFor: () => BAR, history: new Map(),
  ds: { sessions: [], occurrences: [], weights: [], cycles: [] } as Dataset, method: PRESETS.hypertrophy.config, muscles: [], reviews: [], occurrences: [], lastCompletedCycle: null, ...over,
});

describe('ILP-09-01 rules and priority', () => {
  it('no data, no plan → no advice; no external calls (pure)', () => {
    expect(generateAdvice(input())).toEqual([]);
  });

  it('progression with a plan patch; safety on the same exercise suppresses it and comes first', () => {
    const history = new Map([['barbell_bench_press', logged('2026-12-17', 's1', 70)]]);
    const cfg = plan([pe('barbell_bench_press')]);
    const a = generateAdvice(input({ plan: { config: cfg }, history }));
    expect(a.map((x) => x.rule)).toEqual(['progression.increase']);
    expect(a[0]).toMatchObject({ category: 'progress', patch: { kind: 'setWeight', kg: 72.5 }, confidence: expect.stringMatching(/low|medium/) });
    const excluded = entries.map((e) => (e.id === 'barbell_bench_press' ? { ...e, pref: { exercise_ref: e.id, favorite: false, excluded: true, rating: null, target_muscle_feel: null, discomfort: null, preference: null, notes: null } } : e)) as CatalogEntry[];
    const b = generateAdvice(input({ plan: { config: cfg }, history, entries: excluded, lookup: (r) => excluded.find((e) => e.id === r) }));
    expect(b[0]).toMatchObject({ category: 'safety', rule: 'safety.exclusion', confidence: 'high', patch: { kind: 'replaceExercise' } });
    expect(b.some((x) => x.category === 'progress')).toBe(false);
    expect(b[0]?.suppressed[0]).toMatch(/biztonsági javaslat miatt/);
  });

  it('missing RIR never yields high confidence; discomfort text is a non-diagnostic review', () => {
    const history = new Map([['barbell_bench_press', logged('2026-12-17', 's1', 70, 12, null)]]);
    const a = generateAdvice(input({ plan: { config: plan([pe('barbell_bench_press')]) }, history }));
    expect(a.every((x) => x.confidence !== 'high' || x.category !== 'progress')).toBe(true);
    const ds = { sessions: [stat('2026-12-18', [])], occurrences: [], weights: [], cycles: [] } as Dataset;
    const review = { id: 'r1', session_id: ds.sessions[0]!.id, discomfort_note: 'Jobb váll húzódik', deleted_at: null } as unknown as SessionReviewsRow;
    const d = generateAdvice(input({ ds, reviews: [review] }))[0];
    expect(d).toMatchObject({ rule: 'safety.discomfort', confidence: 'low', patch: null });
    expect(d?.reasonHu).toMatch(/nem diagnózis/);
  });

  it('volume below own target → +1 set patch; sorted by priority', () => {
    const muscles = [{ key: 'chest', label: 'Mell', directPerWeek: 4, indirectPerWeek: 0, frequencyPerWeek: 1, plannedPerWeek: 3, target: { min: 10, max: 16 }, status: 'below' } as MuscleRow];
    const a = generateAdvice(input({ plan: { config: plan([pe('barbell_bench_press', { plannedWeightKg: 71 })]) }, muscles }));
    expect(a.map((x) => x.category)).toEqual(['safety', 'volume']); // 71 kg is not loadable in 2,5 kg steps
    expect(a[1]?.patch).toMatchObject({ kind: 'changeSets', delta: 1 });
  });
});

describe('ILP-09-03 context recognitions', () => {
  const sessions = (refs: string[][], over: Partial<StatSession> = {}) => refs.map((r, i) => stat(`2026-12-1${i}`, r, over));

  it('time limit advice only after the limit was actually exceeded', () => {
    const cfg = plan([pe('barbell_bench_press'), pe('db_fly', { plannedWeightKg: null })], { timeLimitMinutes: 60 });
    const under = { sessions: sessions([['barbell_bench_press', 'db_fly'], ['barbell_bench_press', 'db_fly']], { durationSeconds: 3500 }), occurrences: [], weights: [], cycles: [] } as Dataset;
    expect(generateAdvice(input({ plan: { config: cfg }, ds: under })).some((a) => a.rule === 'schedule.time')).toBe(false);
    const over = { ...under, sessions: sessions([['barbell_bench_press', 'db_fly'], ['barbell_bench_press', 'db_fly']], { durationSeconds: 4200 }) };
    expect(generateAdvice(input({ plan: { config: cfg }, ds: over })).find((a) => a.rule === 'schedule.time')?.patch).toMatchObject({ kind: 'changeSets', delta: -1 });
  });

  it('skipped exercise and order trend need 3 comparable sessions', () => {
    const cfg = plan([pe('barbell_bench_press'), pe('db_fly', { plannedWeightKg: null }), pe('overhead_press', { plannedWeightKg: null })]);
    const two = { sessions: sessions([['db_fly', 'barbell_bench_press', 'overhead_press'], ['db_fly', 'barbell_bench_press', 'overhead_press']]), occurrences: [], weights: [], cycles: [] } as Dataset;
    expect(generateAdvice(input({ plan: { config: cfg }, ds: two })).some((a) => a.rule === 'schedule.order')).toBe(false);
    const three = { ...two, sessions: sessions([['db_fly', 'barbell_bench_press', 'overhead_press'], ['db_fly', 'barbell_bench_press', 'overhead_press'], ['db_fly', 'barbell_bench_press', 'overhead_press']]) };
    expect(generateAdvice(input({ plan: { config: cfg }, ds: three })).find((a) => a.rule === 'schedule.order')?.patch).toMatchObject({ kind: 'reorder' });
    expect(consistentOrder(three.sessions, ['barbell_bench_press', 'db_fly', 'overhead_press'])).toEqual(['db_fly', 'barbell_bench_press', 'overhead_press']);
    const skipping = { ...two, sessions: sessions([['barbell_bench_press', 'db_fly'], ['barbell_bench_press', 'db_fly'], ['barbell_bench_press', 'db_fly', 'overhead_press']]) };
    expect(generateAdvice(input({ plan: { config: cfg }, ds: skipping })).find((a) => a.rule === 'schedule.skipped')).toMatchObject({ exerciseRef: 'overhead_press' });
  });

  it('next-set hint from the previous set deviation (achievable loads only)', () => {
    expect(nextSetHint({ loadKg: 70, rir: 0, failed: false }, 2, BAR, 2.5)).toEqual({ kg: 65, reasonHu: expect.stringMatching(/RIR \(0\)/) });
    expect(nextSetHint({ loadKg: 70, rir: 1, failed: false }, 2, BAR, 2.5)).toBeNull();
    expect(nextSetHint({ loadKg: 70, rir: null, failed: true }, 2, BAR, 2.5)?.kg).toBe(65);
    expect(nextSetHint({ loadKg: 70, rir: 5, failed: false }, 2, BAR, 2.5)?.kg).toBe(72.5);
  });
});

describe('ILP-09-04 simulator', () => {
  it('reports plan metrics only (sets, frequency, time, RIR)', () => {
    const cfg = plan([pe('barbell_bench_press')]);
    const next = applyPatch(cfg, { kind: 'changeSets', dayId: 'd1', exerciseId: cfg.days[0]!.exercises[0]!.id, delta: 1 });
    const diff = simulationDiff(simulatePlan(cfg, (r) => byId.get(r)), simulatePlan(next, (r) => byId.get(r)));
    expect(diff).toContain('Mell: heti 3 → 4 közvetlen sorozat');
    expect(diff.some((l) => /perc \(becslés\)/.test(l))).toBe(true);
    expect(simulationDiff(simulatePlan(cfg, (r) => byId.get(r)), simulatePlan(cfg, (r) => byId.get(r)))).toEqual(['A tervezett volumen, gyakoriság és időtartam nem változik.']);
  });
});

describe('ILP-09-02 lifecycle', () => {
  it('no write before acceptance; accept creates a plan version; undo restores; dismissed does not return until new data', async () => {
    const { store } = await makeStore();
    const lookup = (r: string) => byId.get(r);
    const created = await createProgram(store, 'Upper/Lower', plan([pe('barbell_bench_press')]), 'manual', lookup, store.ctx.uuid);
    const cfg = created.config;
    const history = new Map([['barbell_bench_press', logged('2026-12-17', 's1', 70)]]);
    const advice = generateAdvice(input({ plan: { config: cfg }, history }));
    expect(await store.list('recommendations')).toHaveLength(0);
    expect(await store.pendingCount()).toBeGreaterThan(0);
    const before = (await versionsOf(store, created.program.id)).length;

    const rec = await acceptAdvice(store, advice[0]!, created.program, lookup);
    const versions = await versionsOf(store, created.program.id);
    expect(versions).toHaveLength(before + 1);
    expect(configOf(versions[0]!).days[0]!.exercises[0]!.plannedWeightKg).toBe(72.5);
    const programs = await store.list('programs');
    expect(canUndo(rec, programs)).toBe(true);
    await undoAdvice(store, rec, programs, lookup);
    const after = await versionsOf(store, created.program.id);
    expect(configOf(after[0]!).days[0]!.exercises[0]!.plannedWeightKg).toBe(70);
    expect(canUndo(rec, await store.list('programs') as ProgramsRow[])).toBe(false);
    const recs = await store.list('recommendations');
    expect(recs.find((r) => r.id === rec.id)).toMatchObject({ status: 'undone', rationale_hu: rec.rationale_hu, fingerprint: rec.fingerprint });
    expect(acceptedHistory(recs)).toHaveLength(0);

    // Dismiss → hidden; the same fingerprint stays hidden; new data → new fingerprint → visible again.
    const fresh = generateAdvice(input({ plan: { config: configOf(after[0]!) }, history }));
    const d = await decideAdvice(store, fresh[0]!, 'dismissed', { reason: 'Most nem' });
    expect(visibleAdvice(fresh, [d], '2026-12-21')).toHaveLength(0);
    const newer = new Map([['barbell_bench_press', [...logged('2026-12-17', 's1', 70), ...logged('2026-12-20', 's2', 70)]]]);
    expect(visibleAdvice(generateAdvice(input({ plan: { config: configOf(after[0]!) }, history: newer })), [d], '2026-12-21')).toHaveLength(1);
    const def = await decideAdvice(store, fresh[0]!, 'deferred', { deferUntil: '2026-12-24' });
    expect(visibleAdvice(fresh, [def], '2026-12-23')).toHaveLength(0);
    expect(visibleAdvice(fresh, [def], '2026-12-24')).toHaveLength(1);
  });
});
