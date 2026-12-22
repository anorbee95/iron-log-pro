import { buildCatalog } from '@/domain/exercise/catalog';
import { validatePlan } from '@/domain/program/edit';
import type { Rir } from '@/domain/program/types';
import { buildGeneratorContext } from '@/domain/profile/generator-context';
import { applyDeload, cycleProgress, planCycleWeeks } from './cycle';
import { evaluateCycle } from './evaluation';
import { generatePlan } from './generator';
import { effectiveTargetRir, PRESETS, validateMethod } from './method';
import { doubleProgression, fatigueSignal, performanceTrend, returnRecommendation } from './progression';
import { e1rm, e1rmRirAdjusted } from './strength';
import type { LoggedSet } from './types';

const M = PRESETS.hypertrophy.config;
const set = (sessionId: string, date: string, loadKg: number, reps: number | null, rir: Rir | null, extra: Partial<LoggedSet> = {}): LoggedSet => ({
  sessionId, date, exerciseRef: 'barbell_bench_press', setType: 'work', status: 'done', loadKg, addedKg: null, assistKg: null, reps, rir, failed: false,
  targetRepMin: 8, targetRepMax: 10, targetRir: '2', deload: false, ...extra,
});
const session = (id: string, date: string, load: number, reps: (number | null)[], rirs: (Rir | null)[]) => reps.map((r, i) => set(id, date, load, r, rirs[i] ?? null));
const prog = (history: LoggedSet[], achievable = [60, 65, 70, 72, 75, 80]) =>
  doubleProgression({ exerciseRef: 'barbell_bench_press', history, prescribedSets: 3, repMax: 10, targetRir: '2', incrementKg: 2, achievable, method: M });

describe('double progression (TRAINING_ENGINE_SPEC fixtures)', () => {
  it('70 kg 10/10/10 at RIR 2/2/2 with 72 available → propose 72', () => {
    const r = prog(session('s1', '2026-12-20', 70, [10, 10, 10], ['2', '2', '2']));
    expect(r.kind).toBe('progression.increase');
    expect(r.after).toMatchObject({ loadKg: 72, deltaKg: 2, largeJump: false });
    expect(r.requiresApproval).toBe(true);
    expect(r.sourceIds).toEqual(['s1']);
  });

  it('10/9/10 → no increase', () => {
    expect(prog(session('s1', '2026-12-20', 70, [10, 9, 10], ['2', '2', '2'])).kind).toBe('progression.hold');
  });

  it('missing actual RIR → low-confidence hold, never high confidence', () => {
    const r = prog(session('s1', '2026-12-20', 70, [10, 10, 10], [null, '2', '2']));
    expect(r.kind).toBe('progression.hold');
    expect(r.confidence).toBe('low');
  });

  it('RIR 0 is a valid value (not empty); failed flag → review, not a RIR', () => {
    expect(prog(session('s1', '2026-12-20', 70, [10, 10, 10], ['0', '0', '0'])).kind).toBe('progression.hold');
    const failed = session('s1', '2026-12-20', 70, [10, 10, 8], ['2', '2', null]).map((s, i) => (i === 2 ? { ...s, failed: true } : s));
    expect(prog(failed).kind).toBe('progression.review');
  });

  it('only achievable weights; a bigger real step is flagged as a large jump', () => {
    const r = prog(session('s1', '2026-12-20', 70, [10, 10, 10], ['2', '2', '2']), [60, 70, 80]);
    expect(r.after).toMatchObject({ loadKg: 80, largeJump: true });
    expect(r.severity).toBe('warning');
    expect(prog(session('s1', '2026-12-20', 80, [10, 10, 10], ['2', '2', '2']), [60, 70, 80]).after.loadKg).toBe(80);
  });

  it('one bad session holds; a persistent miss at the same load proposes a reduction to an achievable weight', () => {
    expect(prog(session('s1', '2026-12-20', 70, [8, 7, 7], ['1', '1', '1'])).kind).toBe('progression.hold');
    const three = [...session('s1', '2026-12-10', 70, [8, 7, 7], ['1', '1', '1']), ...session('s2', '2026-12-14', 70, [8, 8, 7], ['1', '1', '1']), ...session('s3', '2026-12-18', 70, [8, 7, 7], ['1', '1', '0'])];
    const r = prog(three);
    expect(r.kind).toBe('progression.reduce');
    expect(r.after.loadKg).toBe(65);
    expect(r.sourceIds).toEqual(['s3', 's2', 's1']);
  });

  it('no history → insufficient data', () => {
    expect(prog([]).kind).toBe('progression.insufficient_data');
  });

  it('is deterministic (same fingerprint for same input)', () => {
    const h = session('s1', '2026-12-20', 70, [10, 10, 10], ['2', '2', '2']);
    expect(prog(h).fingerprint).toBe(prog(h).fingerprint);
  });
});

describe('estimates and trends', () => {
  it('Epley e1RM fixtures', () => {
    expect(e1rm(70, 8)).toBe(88.67);
    expect(e1rmRirAdjusted(70, 8, '2')).toBe(93.33);
    expect(e1rm(100, 1)).toBe(100);
    expect(e1rm(60, 15)).toBeNull();
    expect(e1rmRirAdjusted(70, 8, '5+')).toBeNull();
    expect(e1rmRirAdjusted(70, 8, null)).toBeNull();
  });

  it('no trend for one session, preliminary for two, trend from three; deload sessions excluded', () => {
    const s1 = session('s1', '2026-12-01', 70, [8, 8, 8], ['2', '2', '2']);
    const s2 = session('s2', '2026-12-05', 72, [8, 8, 8], ['2', '2', '2']);
    const s3 = session('s3', '2026-12-09', 74, [8, 8, 8], ['2', '2', '2']);
    expect(performanceTrend(s1, M).status).toBe('none');
    expect(performanceTrend([...s1, ...s2], M)).toMatchObject({ status: 'preliminary', confidence: 'low' });
    expect(performanceTrend([...s1, ...s2, ...s3], M)).toMatchObject({ status: 'improving', sessions: 3 });
    const deload = session('d', '2026-12-12', 50, [8, 8], ['4', '4']).map((x) => ({ ...x, deload: true }));
    expect(performanceTrend([...s1, ...s2, ...s3, ...deload], M).sessions).toBe(3);
    const flat = [...s1, ...session('s2', '2026-12-05', 70, [8, 8, 8], ['2', '2', '2']), ...session('s3', '2026-12-09', 70, [8, 8, 8], ['2', '2', '2'])];
    expect(performanceTrend(flat, M).status).toBe('stable');
  });

  it('return after a break is separate and conservative; general fatigue needs more than one signal', () => {
    expect(returnRecommendation('x', 100, 10, [60, 70, 80, 90, 100])).toBeNull();
    expect(returnRecommendation('x', 100, 30, [60, 70, 80, 90, 100])?.after.loadKg).toBe(80);
    expect(returnRecommendation('x', null, 60, [])?.confidence).toBe('low');
    const dec = { status: 'declining' as const, confidence: 'medium' as const, sessions: 3, points: [], reasonHu: '' };
    expect(fatigueSignal([dec], [3]).level).toBe('none');
    expect(fatigueSignal([dec, dec], []).level).toBe('possible');
  });
});

describe('cycle', () => {
  it('6-week default with a configurable last-week deload', () => {
    const weeks = planCycleWeeks(M);
    expect(weeks.map((w) => w.targetRir)).toEqual(['3', '3', '2', '2', '1', '4']);
    expect(weeks.at(-1)).toMatchObject({ phase: 'deload', volumeFactor: 0.5 });
    expect(planCycleWeeks({ ...M, deload: { ...M.deload, enabled: false } }).every((w) => w.phase === 'loading')).toBe(true);
    expect(applyDeload(4, 100, { volumeFactor: 0.5, loadFactor: 0.9 })).toEqual({ workSets: 2, plannedKg: 90 });
  });

  it('4 planned days: 3 completed + 1 skipped → 100 % resolved, 75 % completed, week advances; pause freezes', () => {
    const occ = [{ weekIndex: 1, state: 'completed' as const }, { weekIndex: 1, state: 'completed' as const }, { weekIndex: 1, state: 'completed' as const }, { weekIndex: 1, state: 'skipped' as const }];
    expect(cycleProgress(6, 4, occ, false, 1)).toMatchObject({ currentWeek: 2, resolvedPct: 100, completionPct: 75 });
    expect(cycleProgress(6, 4, occ.slice(0, 3), false, 1).currentWeek).toBe(1);
    expect(cycleProgress(6, 4, occ, true, 1).currentWeek).toBe(1);
  });

  it('effective target RIR precedence: set > exercise > week', () => {
    expect(effectiveTargetRir('1', '2', '3')).toBe('1');
    expect(effectiveTargetRir(undefined, '2', '3')).toBe('2');
    expect(effectiveTargetRir(null, null, '3')).toBe('3');
    expect(effectiveTargetRir(null, null, null)).toBeNull();
  });
});

describe('method profiles', () => {
  it('four valid presets; custom values validated', () => {
    for (const p of Object.values(PRESETS)) expect(validateMethod(p.config)).toEqual([]);
    expect(validateMethod({ ...M, repMin: 12, repMax: 8 })).toContain('A minimum ismétlés nem lehet nagyobb a maximumnál.');
    expect(validateMethod({ ...M, cycleLengthWeeks: 5 })).toContain('A heti RIR-célok száma egyezzen meg a ciklus hosszával.');
    expect(validateMethod({ ...M, incrementKg: 50 }).length).toBeGreaterThan(0);
  });
});

describe('generator', () => {
  const catalog = buildCatalog([], [{ exercise_ref: 'db_bench_press', excluded: true, favorite: false, rating: null, target_muscle_feel: null, discomfort: null, preference: null, notes: null }]);
  const caps = new Set(['dumbbells', 'bench', 'incline_bench', 'pullup_bar', 'cable_high', 'cable_low'] as const);
  let n = 0;
  const uuid = () => `00000000-0000-4000-a000-${String(++n).padStart(12, '0')}`;
  const ctx = buildGeneratorContext({ goal: 'hypertrophy', experience: 'intermediate', birth_year: 1990, preferred_minutes: null, avoid_patterns: ['hinge'], limitations: null } as never, [{ muscle_id: 'side_delts', priority: 3, target_min_sets: null, target_max_sets: null } as never], 2026);

  it('is deterministic, offline, valid, and never uses excluded, incompatible or avoided exercises', () => {
    const a = generatePlan({ context: ctx, daysPerWeek: 4, catalog, caps, method: M, withHistory: new Set(), uuid: () => 'x' });
    const b = generatePlan({ context: ctx, daysPerWeek: 4, catalog, caps, method: M, withHistory: new Set(), uuid: () => 'x' });
    expect(JSON.stringify(a.config)).toBe(JSON.stringify(b.config));
    const g = generatePlan({ context: ctx, daysPerWeek: 4, catalog, caps, method: M, withHistory: new Set(), uuid });
    expect(validatePlan(g.config, 'Generált')).toEqual([]);
    const refs = g.config.days.flatMap((d) => d.exercises.map((e) => e.exerciseRef));
    expect(refs).not.toContain('db_bench_press');
    for (const ref of refs) {
      const e = catalog.find((c) => c.id === ref)!;
      expect(e.requires.every((r) => caps.has(r as never))).toBe(true);
      expect(e.pattern).not.toBe('hinge');
    }
    const side = g.config.days.flatMap((d) => d.exercises).find((e) => catalog.find((c) => c.id === e.exerciseRef)?.primaryMuscle === 'side_delts');
    expect(side?.workSets).toBe(M.workSets + 1);
    expect(g.compromises.some((c) => c.includes('Combhajlító'))).toBe(true);
    expect(g.explanations.length).toBeGreaterThan(0);
  });

  it('fits a time budget with explained compromises', () => {
    const tight = { ...ctx, preferredMinutes: 35 };
    const g = generatePlan({ context: tight, daysPerWeek: 3, catalog, caps, method: M, withHistory: new Set(), uuid });
    expect(g.compromises.some((c) => c.includes('időkeret'))).toBe(true);
  });
});

describe('cycle evaluation', () => {
  it('links sources, proposes next start loads, marks insufficient data; activates nothing', () => {
    const sets = [...session('s1', '2026-12-01', 70, [10, 10, 10], ['2', '2', '2']), ...session('s2', '2026-12-05', 72, [10, 10, 10], ['2', '2', '2'])];
    const ev = evaluateCycle({
      setsByExercise: new Map([['barbell_bench_press', sets], ['db_curl', session('c1', '2026-12-01', 10, [12], ['2']).map((s) => ({ ...s, exerciseRef: 'db_curl' }))]]),
      catalog: buildCatalog([], []), method: M, resolvedPct: 100, completionPct: 60,
      achievableFor: () => [70, 72, 74, 76], planned: new Map([['barbell_bench_press', { prescribedSets: 3, repMax: 10, targetRir: '2' as Rir }]]),
    });
    const bench = ev.exercises.find((e) => e.exerciseRef === 'barbell_bench_press')!;
    expect(bench.sourceSessionIds).toEqual(['s2', 's1']);
    expect(bench.nextStartKg).toBe(74);
    expect(ev.exercises.find((e) => e.exerciseRef === 'db_curl')?.advice).toBe('insufficient_data');
    expect(ev.notesHu.join(' ')).toMatch(/60 %/);
  });
});
