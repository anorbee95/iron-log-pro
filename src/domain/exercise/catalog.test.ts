import type { EquipmentRow } from '@/data/schema/types.gen';
import { achievableLoads, capabilities } from '@/domain/equipment/inventory';
import { buildCatalog, filterCatalog, generationCandidates, isCompatible, rankSubstitutions, searchKey, type ExercisePreference } from './catalog';
import { SEED_EXERCISES } from './seed';
import { IMPLEMENTS, LOAD_MODES, MUSCLES, PATTERNS, REQUIREMENTS } from './taxonomy';

const eq = (kind: EquipmentRow['kind'], extra: Partial<EquipmentRow> = {}) => ({
  kind, name: kind, bar_mass_kg: null, unit_weight_kg: null, quantity: 1, max_load_kg: null, increment_kg: null,
  supported_modes: [], constraints: null, deleted_at: null, ...extra,
}) as EquipmentRow;

const HOME_GYM = [
  eq('barbell', { bar_mass_kg: 20, supported_modes: ['straight'] }),
  eq('plate', { unit_weight_kg: 10, quantity: 4, supported_modes: ['bar'] }), eq('plate', { unit_weight_kg: 5, quantity: 2, supported_modes: ['bar'] }),
  eq('dumbbell_handle', { bar_mass_kg: 2, quantity: 2 }), eq('plate', { unit_weight_kg: 2.5, quantity: 4, supported_modes: ['dumbbell'] }),
  eq('bench', { supported_modes: ['flat', 'incline'] }), eq('pullup_bar'),
  eq('cable', { supported_modes: ['high'], max_load_kg: 50, increment_kg: 5 }),
];
const pref = (exercise_ref: string, p: Partial<ExercisePreference>): ExercisePreference => ({
  exercise_ref, favorite: false, excluded: false, rating: null, target_muscle_feel: null, discomfort: null, preference: null, notes: null, ...p,
});

describe('seed catalog', () => {
  it('has 100–150 unique ids and complete required fields', () => {
    expect(SEED_EXERCISES.length).toBeGreaterThanOrEqual(100);
    expect(SEED_EXERCISES.length).toBeLessThanOrEqual(150);
    expect(new Set(SEED_EXERCISES.map((e) => e.id)).size).toBe(SEED_EXERCISES.length);
    expect(new Set(SEED_EXERCISES.map((e) => e.nameHu)).size).toBe(SEED_EXERCISES.length);
    for (const e of SEED_EXERCISES) {
      expect(e.nameHu.length, e.id).toBeGreaterThan(3);
      expect(e.instructions.length, e.id).toBeGreaterThan(20);
      expect(e.commonErrors.length, e.id).toBeGreaterThan(5);
      expect(MUSCLES[e.primaryMuscle], e.id).toBeDefined();
      e.secondaryMuscles.forEach((m) => expect(MUSCLES[m], `${e.id}:${m}`).toBeDefined());
      expect(PATTERNS[e.pattern], e.id).toBeDefined();
      e.requires.forEach((r) => expect(REQUIREMENTS[r], `${e.id}:${r}`).toBeDefined());
      expect(LOAD_MODES[e.loadMode], e.id).toBeDefined();
      expect(IMPLEMENTS[e.implement], e.id).toBeDefined();
      expect(e.videoUrl, e.id).toBeNull();
      expect(e.loadMode === 'external' ? e.implement !== 'bodyweight' : e.implement === 'bodyweight', e.id).toBe(true);
    }
  });

  it('variants keep separate ids within a variant group', () => {
    const bench = SEED_EXERCISES.filter((e) => e.variantGroup === 'bench_press').map((e) => e.id);
    expect(bench).toEqual(expect.arrayContaining(['barbell_bench_press', 'paused_bench_press', 'close_grip_bench_press']));
  });
});

describe('equipment capabilities and filtering', () => {
  const caps = capabilities(HOME_GYM);
  const catalog = buildCatalog([], [pref('db_fly', { excluded: true }), pref('pull_up', { favorite: true })]);

  it('derives capabilities; a high-pulley-only cable gives no low-cable exercises; no rack means no back squat', () => {
    expect(caps.has('cable_high')).toBe(true);
    expect(caps.has('cable_low')).toBe(false);
    expect(caps.has('rack')).toBe(false);
    const available = filterCatalog(catalog, { onlyAvailable: true }, caps).map((e) => e.id);
    expect(available).toContain('lat_pulldown');
    expect(available).not.toContain('seated_cable_row');
    expect(available).not.toContain('back_squat');
    expect(available).not.toContain('barbell_bench_press');
  });

  it('combines filters, hides excluded by default and searches without accents', () => {
    expect(filterCatalog(catalog, { query: 'fekvenyomas kezisulyzo' }, caps).map((e) => e.id)).toEqual(['db_bench_press']);
    expect(filterCatalog(catalog, { muscle: 'lats', onlyFavorites: true }, caps).map((e) => e.id)).toEqual(['pull_up']);
    expect(filterCatalog(catalog, { query: 'tárogatás kézi' }, caps).map((e) => e.id)).not.toContain('db_fly');
    expect(filterCatalog(catalog, { query: 'tárogatás kézi', showExcluded: true }, caps).map((e) => e.id)).toContain('db_fly');
    expect(filterCatalog(catalog, { query: 'nincs ilyen gyakorlat' }, caps)).toEqual([]);
    expect(searchKey('Őszi Ügy')).toBe('oszi ugy');
  });

  it('excluded exercises are never generation candidates', () => {
    const ids = generationCandidates(catalog, caps).map((e) => e.id);
    expect(ids).not.toContain('db_fly');
    expect(ids.every((id) => isCompatible(catalog.find((e) => e.id === id) ?? { requires: ['rack'] }, caps))).toBe(true);
  });

  it('computes loads per implement from the inventory', () => {
    expect(achievableLoads(HOME_GYM, 'barbell')).toEqual([20, 30, 40, 50, 60, 70]);
    expect(achievableLoads(HOME_GYM, 'dumbbell')).toEqual([2, 7]);
    expect(achievableLoads(HOME_GYM, 'dumbbell', { unilateral: true })).toEqual([2, 7, 12]);
    expect(achievableLoads(HOME_GYM, 'cable', { requirement: 'cable_high' })).toEqual([5, 10, 15, 20, 25, 30, 35, 40, 45, 50]);
    expect(achievableLoads(HOME_GYM, 'cable', { requirement: 'cable_low' })).toEqual([]);
    expect(achievableLoads(HOME_GYM, 'kettlebell')).toEqual([]);
  });
});

describe('substitutions', () => {
  const catalog = buildCatalog([], [pref('goblet_squat', { excluded: true })]);
  const back = SEED_EXERCISES.find((e) => e.id === 'back_squat');

  it('without a rack, alternatives to the back squat are rack-free and compatible', () => {
    const caps = capabilities([eq('dumbbell_fixed', { unit_weight_kg: 20, quantity: 2 }), eq('bench'), eq('kettlebell', { unit_weight_kg: 16 })]);
    if (!back) throw new Error('seed missing back_squat');
    const subs = rankSubstitutions(back, catalog, caps);
    expect(subs.length).toBeGreaterThan(2);
    for (const s of subs) {
      expect(s.entry.requires).not.toContain('rack');
      expect(isCompatible(s.entry, caps)).toBe(true);
      expect(s.entry.id).not.toBe('goblet_squat');
    }
    expect(subs[0]?.entry.primaryMuscle).toBe('quads');
    expect(subs[0]?.reasons.length).toBeGreaterThan(0);
  });

  it('does not mutate its inputs', () => {
    const caps = capabilities(HOME_GYM);
    const before = JSON.stringify(catalog);
    if (!back) throw new Error('seed missing back_squat');
    rankSubstitutions(back, catalog, caps);
    expect(JSON.stringify(catalog)).toBe(before);
  });
});
