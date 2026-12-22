import type { BodyMeasurementsRow, InterruptionsRow, NutritionEntriesRow, NutritionTargetsRow, WeightEntriesRow } from '@/data/schema/types.gen';
import { MemoryRemote } from '@/data/sync/memory-remote';
import { syncPhotos } from '@/data/photo-sync';
import { compareMeasurements, fitSize, goalProgress, missingCircumferences, pairPhotos, recentBreak, weighInDue, weightSeries } from '@/domain/body/body';
import type { Dataset } from '@/domain/stats/dataset';
import { makeStore, OWNER } from '@/test/idb';
import { dayActivity, dayNutrition, deviationText, recoveryState, scaleFood, sum, targetOn, times } from './lifestyle';
import { NO_CAUSALITY, weeklyLifestyle } from './weekly';

const w = (local_date: string, kg: number) => ({ local_date, kg, deleted_at: null }) as unknown as WeightEntriesRow;

describe('ILP-08-01 bodyweight', () => {
  it('7-day average uses real entries only (≥ 3 in window), no interpolation of missing days', () => {
    const s = weightSeries([w('2026-12-01', 82), w('2026-12-03', 81), w('2026-12-07', 80), w('2026-12-20', 79)]);
    expect(s.map((p) => [p.date, p.avg7, p.avgCount])).toEqual([['2026-12-01', null, 1], ['2026-12-03', null, 2], ['2026-12-07', 81, 3], ['2026-12-20', null, 1]]);
    expect(s).toHaveLength(4); // no invented points between 12-07 and 12-20
  });

  it('a corrected date recomputes; goal and milestones are plain progress, no prescription', () => {
    const before = weightSeries([w('2026-12-01', 82), w('2026-12-02', 81), w('2026-12-03', 80)]);
    const after = weightSeries([w('2026-12-01', 82), w('2026-11-20', 81), w('2026-12-03', 80)]);
    expect(before.at(-1)?.avg7).toBe(81);
    expect(after.at(-1)?.avg7).toBeNull();
    const g = goalProgress(before, 75, [{ id: 'm', label: 'Első', kg: 80.5, date: null }, { id: 'n', label: 'Második', kg: 78, date: null }]);
    expect(g.remainingKg).toBe(5);
    expect(g.reached.map((m) => m.reached)).toEqual([true, false]);
  });

  it('weekly weigh-in reminder only from the chosen weekday and only without an entry this week', () => {
    expect(weighInDue([], '2026-12-21', 1)).toBe(true); // Monday
    expect(weighInDue([], '2026-12-21', 3)).toBe(false);
    expect(weighInDue([w('2026-12-21', 80)], '2026-12-23', 1)).toBe(false);
    expect(weighInDue([], '2026-12-21', null)).toBe(false);
  });
});

describe('ILP-08-02 measurements', () => {
  it('a full measurement needs all five circumferences; composition stays optional', () => {
    expect(missingCircumferences({ date: 'x', values: { waist_cm: 82, chest_cm: 100 } })).toEqual(['hip_cm', 'arm_cm', 'thigh_cm']);
    expect(missingCircumferences({ date: 'x', values: { waist_cm: 82, chest_cm: 100, hip_cm: 95, arm_cm: 36, thigh_cm: 58 } })).toEqual([]);
    const m = (d: string, waist: number, fat: number | null) => ({ local_date: d, waist_cm: waist, chest_cm: 100, hip_cm: 95, arm_cm: 36, thigh_cm: 58, fat_pct: fat, muscle_kg: null }) as unknown as BodyMeasurementsRow;
    const diff = compareMeasurements(m('2026-11-01', 84, 18), m('2026-12-01', 82.5, null));
    expect(diff.find((r) => r.key === 'waist_cm')?.diff).toBe(-1.5);
    expect(diff.find((r) => r.key === 'fat_pct')?.diff).toBeNull();
  });
});

describe('ILP-08-03/04 photos', () => {
  it('optimised size never upscales; pairs need the same view on both dates', () => {
    expect(fitSize(4032, 3024)).toEqual({ width: 1600, height: 1200 });
    expect(fitSize(800, 600)).toEqual({ width: 800, height: 600 });
    const ph = [{ local_date: 'a', view: 'front' as const }, { local_date: 'b', view: 'side' as const }];
    expect(pairPhotos(ph, 'a', 'b', 'front')).toEqual({ a: ph[0], b: null });
  });

  it('upload goes to private storage, the local copy is dropped unless kept, deletion removes the file but not measurements', async () => {
    const { store } = await makeStore();
    const remote = new MemoryRemote(OWNER);
    const blob = new Blob(['x'], { type: 'image/webp' });
    await store.put('weight_entries', { local_date: '2026-12-21', kg: 80 });
    const a = await store.put('photos', { local_date: '2026-12-21', view: 'front', storage_path: `${OWNER}/a.webp`, width: 1, height: 1, mime: 'image/webp', size_bytes: 1, cache_locally: false });
    const b = await store.put('photos', { local_date: '2026-12-21', view: 'side', storage_path: `${OWNER}/b.webp`, width: 1, height: 1, mime: 'image/webp', size_bytes: 1, cache_locally: true });
    await store.savePhotoBlob({ id: a.id, blob, path: `${OWNER}/a.webp`, uploaded: false });
    await store.savePhotoBlob({ id: b.id, blob, path: `${OWNER}/b.webp`, uploaded: false });
    remote.offline = true;
    expect(await syncPhotos(store, remote.photos)).toMatchObject({ uploaded: 0, failed: 2 });
    expect((await store.listPhotoBlobs()).length).toBe(2); // kept locally while offline
    remote.offline = false;
    expect(await syncPhotos(store, remote.photos)).toMatchObject({ uploaded: 2 });
    expect([...remote.files.keys()].sort()).toEqual([`${OWNER}/a.webp`, `${OWNER}/b.webp`]);
    expect((await store.listPhotoBlobs()).map((x) => x.id)).toEqual([b.id]);
    expect(await remote.photos.signedUrl(`${OWNER}/a.webp`, 300)).toMatch(/expires=300/);
    await store.remove('photos', b.id);
    await store.deletePhotoBlob(b.id);
    expect(await syncPhotos(store, remote.photos)).toMatchObject({ removed: 1 });
    expect([...remote.files.keys()]).toEqual([`${OWNER}/a.webp`]);
    expect(await store.list('weight_entries')).toHaveLength(1);
    expect(await syncPhotos(store, remote.photos)).toMatchObject({ removed: 0 });
  });
});

describe('ILP-08-05/06 recovery and breaks', () => {
  it('missing answers are not bad; two weak signals only suggest a lighter day', () => {
    expect(recoveryState({})).toMatchObject({ level: 'unknown', suggestLighter: false });
    expect(recoveryState({ energy: 2 })).toMatchObject({ level: 'ok', suggestLighter: false });
    expect(recoveryState({ energy: 2, sleepHours: 5 })).toMatchObject({ level: 'reduced', suggestLighter: true, signals: ['alacsony energia', 'kevés alvás'] });
    expect(recoveryState({ energy: 4, fatigue: 2 }).textHu).toMatch(/Jó állapot/);
  });

  it('recent or running break gives return context', () => {
    const br = (s: string, e: string | null) => ({ start_date: s, end_date: e, deleted_at: null, kind: 'illness' }) as unknown as InterruptionsRow;
    expect(recentBreak([br('2026-12-01', '2026-12-10')], '2026-12-21')?.start_date).toBe('2026-12-01');
    expect(recentBreak([br('2026-10-01', '2026-10-10')], '2026-12-21')).toBeNull();
    expect(recentBreak([br('2026-12-18', null)], '2026-12-21')?.end_date).toBeNull();
  });
});

describe('ILP-08-07/08 nutrition, activity, hydration', () => {
  it('serving scaling, meal multiplier, target in force, neutral deviation', () => {
    const oats = { serving_size: 100, energy_kcal: 370, protein_g: 13, carbs_g: 60, fat_g: 7 };
    expect(scaleFood(oats, 150)).toEqual({ energy_kcal: 555, protein_g: 19.5, carbs_g: 90, fat_g: 10.5 });
    expect(times(sum([scaleFood(oats, 50), { energy_kcal: 100, protein_g: 10 }]), 2)).toEqual({ energy_kcal: 570, protein_g: 33, carbs_g: 60, fat_g: 7 });
    const t = (d: string, kcal: number) => ({ effective_date: d, energy_kcal: kcal, deleted_at: null }) as unknown as NutritionTargetsRow;
    expect(targetOn([t('2026-12-01', 2500), t('2026-12-15', 2300)], '2026-12-10')?.energy_kcal).toBe(2500);
    expect(targetOn([t('2026-12-15', 2300)], '2026-12-10')).toBeNull();
    expect(deviationText(2400, 2300, 'kcal')).toBe('+100 kcal a saját célhoz képest');
    expect(deviationText(2400, null, 'kcal')).toBe('');
    const e = (d: string, kcal: number) => ({ local_date: d, energy_kcal: kcal, protein_g: 0, carbs_g: 0, fat_g: 0, deleted_at: null }) as unknown as NutritionEntriesRow;
    expect(dayNutrition([e('2026-12-21', 500), e('2026-12-21', 700), e('2026-12-20', 1)], '2026-12-21')).toMatchObject({ energy_kcal: 1200, count: 2 });
  });

  it('daily activity totals', () => {
    const a = [
      { local_date: 'd', kind: 'steps', steps: 8000, duration_min: null, distance_km: null, deleted_at: null },
      { local_date: 'd', kind: 'cardio', steps: null, duration_min: 30, distance_km: 5, deleted_at: null },
    ] as never;
    expect(dayActivity(a, 'd')).toMatchObject({ steps: 8000, minutes: 30, distanceKm: 5, count: 2, byKind: { cardio: 30, steps: 0 } });
  });
});

describe('ILP-08-09 weekly lifestyle summary', () => {
  it('shows figures side by side, names missing data, claims no causality', () => {
    const ds: Dataset = { sessions: [], occurrences: [], weights: [w('2026-12-14', 81), w('2026-12-16', 80)], cycles: [] };
    const r = weeklyLifestyle({ week: { start: '2026-12-14', end: '2026-12-20' }, weights: [w('2026-12-08', 82), ...ds.weights], measurements: [], activity: [], hydration: [], nutrition: [], targets: [], reviews: [], ds });
    expect(r.weight).toEqual({ entries: 2, avg: 80.5, previousAvg: 82, change: -1.5 });
    expect(r.lines.filter((l) => l.endsWith('nincs adat'))).toHaveLength(6);
    expect(r.lines.at(-1)).toBe(NO_CAUSALITY);
    expect(r.lines.join(' ')).not.toMatch(/miatt|okozta|megtartott|izomvesztés/);
  });
});
