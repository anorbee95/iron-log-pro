import type { MesocyclesRow, ScheduledOccurrencesRow, WeightEntriesRow } from '@/data/schema/types.gen';
import type { CatalogExercise } from '@/domain/exercise/taxonomy';
import type { Dataset, StatExercise, StatSession, StatSet } from './dataset';
import { EXPORT_COLUMNS, exportRows, toCsv, toXlsx, crc32 } from './export';
import { monthCalendar, periodMetrics, periodOf, sessionTimes } from './metrics';
import { muscleVolume } from './muscles';
import { allTimeBests, recordEvents } from './records';
import { compareText, weeklyReport } from './reports';
import { asPercentOfFirst, exerciseSeries, smoothed } from './series';

const entry = (id: string, primary: string, secondary: string[] = [], loadMode: CatalogExercise['loadMode'] = 'external') =>
  ({ id, nameHu: id, primaryMuscle: primary, secondaryMuscles: secondary, loadMode, variantGroup: null } as unknown as CatalogExercise);
const BENCH = entry('bench', 'chest', ['triceps', 'front_delts']);
const PULLUP = entry('pullup', 'lats', ['biceps'], 'bodyweight');

let n = 0;
const set = (loadKg: number | null, reps: number | null, over: Partial<StatSet> = {}): StatSet => ({
  id: `x${++n}`, index: 0, setType: 'work', done: true, failed: false, loadKg, reps, rir: null, rirLowerBound: false, restSeconds: null, ...over,
});
const ex = (e: CatalogExercise, sets: StatSet[]): StatExercise => ({ id: `e${++n}`, exerciseRef: e.id, nameHu: e.id, loadMode: e.loadMode, entry: e, sets });
const ses = (date: string, exercises: StatExercise[], over: Partial<StatSession> = {}): StatSession => ({
  id: `s-${date}-${++n}`, date, title: 'A', state: 'complete', spontaneous: false, startedAt: `${date}T16:00:00Z`, durationSeconds: 3600, timeLimitMinutes: null, planVersionId: null, exercises, ...over,
});
const occ = (date: string, state: 'completed' | 'skipped') => ({ scheduled_date: date, state, deleted_at: null } as unknown as ScheduledOccurrencesRow);
const ds = (sessions: StatSession[], extra: Partial<Dataset> = {}): Dataset => ({ sessions, occurrences: [], weights: [], cycles: [], ...extra });

describe('ILP-07-01 periods, metrics, calendar', () => {
  it('period boundaries are inclusive and correct across months and years', () => {
    expect(periodOf('week', '2026-12-31')).toMatchObject({ start: '2026-12-28', end: '2027-01-03' });
    expect(periodOf('week', '2026-12-21', -1)).toMatchObject({ start: '2026-12-14', end: '2026-12-20' });
    expect(periodOf('month', '2028-02-10')).toMatchObject({ start: '2028-02-01', end: '2028-02-29', label: '2028. február' });
    expect(periodOf('month', '2027-01-15', -1)).toMatchObject({ start: '2026-12-01', end: '2026-12-31' });
    expect(periodOf('year', '2026-06-01')).toMatchObject({ start: '2026-01-01', end: '2026-12-31' });
  });

  it('spontaneous counted apart; skip is not completion; no resolved day → null, not 0 %', () => {
    const data = ds([ses('2026-12-14', [ex(BENCH, [set(60, 10, { rir: 2 }), set(60, 8, { rir: 1 })])]), ses('2026-12-20', [ex(BENCH, [set(50, 10)])], { state: 'spontaneous', spontaneous: true }), ses('2026-12-21', [])],
      { occurrences: [occ('2026-12-14', 'completed'), occ('2026-12-16', 'skipped')] });
    const m = periodMetrics(data, periodOf('week', '2026-12-14'), '2026-12-21');
    expect(m).toMatchObject({ plannedWorkouts: 1, spontaneousWorkouts: 1, workSets: 3, reps: 28, volumeKg: 1580, avgRir: 1.5, rirSamples: 2, completedDays: 1, skippedDays: 1, completionPct: 50 });
    expect(m.avgRestSeconds).toBeNull();
    expect(periodMetrics(ds([]), periodOf('week', '2026-12-14'), '2026-12-21').completionPct).toBeNull();
  });

  it('calendar marks completed, spontaneous, skipped and future planned days only', () => {
    const data = ds([ses('2026-12-14', []), ses('2026-12-15', [], { state: 'spontaneous', spontaneous: true })], { occurrences: [occ('2026-12-16', 'skipped')] });
    const cal = monthCalendar(data, '2026-12-01', '2026-12-21', [1, 4]);
    const at = (d: string) => cal.find((c) => c.date === d)?.statuses;
    expect(cal[0]?.date).toBe('2026-11-30');
    expect(cal.length % 7).toBe(0);
    expect(at('2026-12-14')).toEqual(['completed']);
    expect(at('2026-12-15')).toEqual(['spontaneous']);
    expect(at('2026-12-16')).toEqual(['skipped']);
    expect(at('2026-12-07')).toEqual(['none']); // past Monday never retro-marked as planned
    expect(at('2026-12-24')).toEqual(['planned']);
  });

  it('work time is known only when every rest was measured', () => {
    const s = ses('2026-12-14', [ex(BENCH, [set(60, 10, { restSeconds: 120 }), set(60, 10, { restSeconds: 90 }), set(60, 10)])]);
    expect(sessionTimes(s)).toEqual({ durationSeconds: 3600, restSeconds: 210, restKnownAll: true, workSeconds: 3390 });
    const u = ses('2026-12-14', [ex(BENCH, [set(60, 10), set(60, 10)])]);
    expect(sessionTimes(u).workSeconds).toBeNull();
  });
});

describe('ILP-07-02 exercise series', () => {
  const data = ds([
    ses('2026-12-01', [ex(BENCH, [set(60, 10, { rir: 2 }), set(62.5, 8, { failed: true })])]),
    ses('2026-12-08', [ex(PULLUP, [set(null, 8)])]),
    ses('2026-12-10', [ex(BENCH, [set(65, 8)])]),
    ses('2026-12-17', [ex(BENCH, [set(67.5, 8, { rir: 1 })])]),
  ], { weights: [{ local_date: '2026-12-05', kg: 80, deleted_at: null } as unknown as WeightEntriesRow] });

  it('real dates, one point per session; unmeasured values are null, not zero', () => {
    expect(exerciseSeries(data, 'bench', 'maxLoad').map((p) => [p.date, p.value])).toEqual([['2026-12-01', 62.5], ['2026-12-10', 65], ['2026-12-17', 67.5]]);
    expect(exerciseSeries(data, 'bench', 'avgRir').map((p) => p.value)).toEqual([2, null, 1]);
    expect(exerciseSeries(data, 'bench', 'relative').map((p) => p.value)).toEqual([null, 1.03, 1.07]);
    expect(exerciseSeries(data, 'pullup', 'e1rm').map((p) => p.value)).toEqual([null]);
  });

  it('two sessions on the same date give one point (true time axis)', () => {
    const d = ds([ses('2026-12-01', [ex(BENCH, [set(60, 10)])]), ses('2026-12-01', [ex(BENCH, [set(70, 5)])])]);
    expect(exerciseSeries(d, 'bench', 'maxLoad')).toHaveLength(1);
    expect(exerciseSeries(d, 'bench', 'sets')[0]?.value).toBe(2);
    expect(exerciseSeries(d, 'bench', 'maxLoad')[0]?.value).toBe(70);
  });

  it('e1RM is an estimate from non-failed sets; trend needs ≥ 3 measured points; % is relative to the first point', () => {
    expect(exerciseSeries(data, 'bench', 'e1rm').map((p) => p.value)).toEqual([80, 82.3, 85.5]);
    expect(smoothed(exerciseSeries(data, 'bench', 'e1rm')).map((p) => p.value)).toEqual([81.15, 82.6, 83.9]);
    expect(smoothed(exerciseSeries(data, 'bench', 'avgRir'))).toEqual([]);
    expect(asPercentOfFirst(exerciseSeries(data, 'bench', 'maxLoad')).map((p) => p.value)).toEqual([0, 4, 8]);
  });
});

describe('ILP-07-03 records', () => {
  it('warmups, skipped and failed sets are excluded; the first value is a baseline; corrections recompute', () => {
    const first = ses('2026-01-05', [ex(BENCH, [set(40, 10, { setType: 'warmup' }), set(60, 10)])]);
    const second = ses('2026-01-12', [ex(BENCH, [set(100, 5, { setType: 'warmup' }), set(80, 1, { failed: true }), set(62.5, 10), set(70, 3, { done: false })])]);
    const events = recordEvents(ds([first, second]));
    expect(events.filter((e) => e.scope === 'all').map((e) => [e.type, e.value, e.previous])).toEqual([['weight', 62.5, 60], ['e1rm', 83.3, 80], ['volume', 625, 600]]);
    expect(recordEvents(ds([first]))).toEqual([]);
    // Same-day correction: 62,5 → 60 kg removes the weight record.
    const corrected = { ...second, exercises: [ex(BENCH, [set(60, 10)])] };
    expect(recordEvents(ds([first, corrected])).filter((e) => e.scope === 'all')).toEqual([]);
    expect(allTimeBests(ds([first, second]))[0]?.bests.weight).toEqual({ value: 62.5, date: '2026-01-12' });
  });

  it('year and cycle scopes start their own baseline; reps at a given load', () => {
    const cycles = [{ id: 'c1', started_on: '2027-01-01', ended_on: null, deleted_at: null } as unknown as MesocyclesRow];
    const events = recordEvents(ds([
      ses('2026-12-20', [ex(BENCH, [set(60, 8)])]), ses('2027-01-04', [ex(BENCH, [set(60, 9)])]), ses('2027-01-11', [ex(BENCH, [set(60, 10)])]),
    ], { cycles }));
    expect(events.filter((e) => e.scope === 'all' && e.type === 'repsAtLoad').map((e) => [e.date, e.value, e.loadKg])).toEqual([['2027-01-04', 9, 60], ['2027-01-11', 10, 60]]);
    expect(events.filter((e) => e.scope === 'year' && e.type === 'repsAtLoad').map((e) => e.date)).toEqual(['2027-01-11']);
    expect(events.filter((e) => e.scope === 'cycle').map((e) => e.date)).toContain('2027-01-11');
  });
});

describe('ILP-07-04 muscles', () => {
  it('3 chest sets are 3 direct chest sets, not 3 direct triceps; indirect is a separate estimate', () => {
    const data = ds([ses('2026-12-14', [ex(BENCH, [set(60, 10), set(60, 10), set(60, 10), set(60, 5, { setType: 'warmup' })])])]);
    const rows = muscleVolume(data, periodOf('week', '2026-12-14'), '2026-12-20', { priorities: [{ muscle_id: 'chest', target_min_sets: 10, target_max_sets: 20, deleted_at: null } as never], planned: null });
    const r = (k: string) => rows.find((x) => x.key === k);
    expect(r('chest')).toMatchObject({ directPerWeek: 3, indirectPerWeek: 0, frequencyPerWeek: 1, status: 'below', target: { min: 10, max: 20 } });
    expect(r('triceps')).toMatchObject({ directPerWeek: 0, indirectPerWeek: 1.5, status: 'none' });
    expect(r('front_delts')?.indirectPerWeek).toBe(1.5);
    expect(rows.map((x) => x.key)).toContain('rear_delts');
  });
});

describe('ILP-07-05 reports', () => {
  it('plain text, honest empty values, no composite score; differing methods are stated', () => {
    const p = periodOf('week', '2026-12-14');
    const r = weeklyReport(ds([]), p, '2026-12-21', [], []);
    expect(r.short).toMatch(/nem volt rögzített edzés/);
    expect(r.detailed).toMatch(/Tervteljesítés: nincs tervezett nap/);
    expect(r.detailed).toMatch(/Átlagos RIR: nincs rögzítve/);
    expect(r.detailed).not.toMatch(/pontszám|score/i);
    const m = periodMetrics(ds([]), p, '2026-12-21');
    expect(compareText({ label: 'A', m, method: '8–12 ism.' }, { label: 'B', m, method: '3–6 ism.' })).toMatch(/eltérő cél\/módszertan/);
  });
});

describe('ILP-07-06 export', () => {
  const data = ds([ses('2026-12-14', [ex(BENCH, [set(62.5, 10, { rir: 5, rirLowerBound: true, restSeconds: 90 }), set(null, null, { done: false })])], { title: 'Felsőtest; "A"' })]);

  it('CSV and XLSX contain exactly the same rows; unknown is empty; ISO dates', () => {
    const rows = exportRows(data);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual(['2026-12-14', 'Felsőtest; "A"', 'teljes', 'bench', 'bench', 1, 'munka', 'igen', 62.5, 10, '5+', 'nem', 90, 3600]);
    expect(rows[1]?.slice(7, 12)).toEqual(['nem', null, null, null, null]);
    const csv = toCsv(EXPORT_COLUMNS, rows).split('\r\n');
    expect(csv[1]).toBe('2026-12-14;"Felsőtest; ""A""";teljes;bench;bench;1;munka;igen;62,5;10;5+;nem;90;3600');
    const xlsx = toXlsx('Sorozatok', EXPORT_COLUMNS, rows);
    const text = new TextDecoder().decode(xlsx);
    const sheet = text.slice(text.indexOf('<sheetData>'), text.indexOf('</sheetData>'));
    const xlsxRows = [...sheet.matchAll(/<row r="(\d+)">(.*?)<\/row>/g)].map((m) => [...(m[2] ?? '').matchAll(/<c r="([A-Z]+)\d+"[^>]*>(?:<v>([^<]*)<\/v>|<is><t[^>]*>([^<]*)<\/t><\/is>)<\/c>/g)].map((c) => [c[1], c[2] ?? c[3]]));
    expect(xlsxRows).toHaveLength(3);
    const back = (r: (string | undefined)[][]) => EXPORT_COLUMNS.map((_, i) => { const c = r.find((x) => x[0] === String.fromCharCode(65 + i)); return c ? c[1] : null; });
    expect(back(xlsxRows[1]!)).toEqual(rows[0]!.map((v) => (v === null ? null : String(v).replace('&quot;', '"'))).map((v) => (v === 'Felsőtest; "A"' ? 'Felsőtest; &quot;A&quot;' : v)));
    expect(back(xlsxRows[2]!).slice(8, 12)).toEqual([null, null, null, null]);
    expect(String.fromCharCode(...xlsx.slice(0, 2))).toBe('PK');
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });

  it('empty state: no rows', () => {
    expect(exportRows(ds([]))).toEqual([]);
  });
});
