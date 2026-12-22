import type { ActivityEntriesRow, FoodsRow, HydrationEntriesRow, NutritionEntriesRow, NutritionTargetsRow } from '@/data/schema/types.gen';
import type { ReviewRatings } from '@/domain/workout/draft';

// Recovery, nutrition, activity and hydration (ILP-08-05, 08-07, 08-08). Everything is manual and
// optional; a missing value is "not recorded", never "bad"; deviations are shown neutrally.

const r1 = (v: number) => Math.round(v * 10) / 10;

// ---------------------------------------------------------------- recovery (workout days only)

export interface RecoveryState {
  level: 'unknown' | 'ok' | 'reduced';
  signals: string[];
  textHu: string;
  /** A lighter day is only SUGGESTED; the user accepts it (or not) before the workout. */
  suggestLighter: boolean;
}

/**
 * Pre-workout check-in → text state. Two or more weak signals suggest a lighter day. ENGINEERING
 * ASSUMPTION (E-39): weak = energy/sleep quality/mood/wellbeing ≤ 2, fatigue/soreness/stress ≥ 4,
 * sleep under 6 h. Missing answers are ignored, not counted as bad.
 */
export function recoveryState(r: Partial<ReviewRatings>): RecoveryState {
  const answered = [r.energy, r.sleepQuality, r.mood, r.wellbeing, r.fatigue, r.soreness, r.stress, r.sleepHours].filter((v) => v !== null && v !== undefined).length;
  if (answered === 0) return { level: 'unknown', signals: [], textHu: 'Nincs kitöltött állapotfelmérés – ez nem számít rossz jelnek.', suggestLighter: false };
  const s: string[] = [];
  const low = (v: number | null | undefined, label: string) => { if (v != null && v <= 2) s.push(label); };
  const high = (v: number | null | undefined, label: string) => { if (v != null && v >= 4) s.push(label); };
  low(r.energy, 'alacsony energia'); low(r.sleepQuality, 'gyenge alvás'); low(r.mood, 'rossz kedv'); low(r.wellbeing, 'rossz közérzet');
  high(r.fatigue, 'nagy fáradtság'); high(r.soreness, 'erős izomláz'); high(r.stress, 'magas stressz');
  if (r.sleepHours != null && r.sleepHours < 6) s.push('kevés alvás');
  if (s.length >= 2) return { level: 'reduced', signals: s, textHu: `Gyengébb állapot (${s.join(', ')}). Könnyített nap javasolt – csak ha elfogadod.`, suggestLighter: true };
  return { level: 'ok', signals: s, textHu: s.length ? `Egy gyenge jel (${s[0]}); a tervezett edzés mehet.` : 'Jó állapot a megadott értékek alapján.', suggestLighter: false };
}

// ---------------------------------------------------------------- nutrition

export interface Nutrients { energy_kcal: number; protein_g: number; carbs_g: number; fat_g: number }
export const ZERO: Nutrients = { energy_kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0 };
const n0 = (v: number | null | undefined) => v ?? 0;

/** Nutrients for `amount` in the food's serving unit (e.g. 150 g of a food defined per 100 g → × 1,5). */
export function scaleFood(f: Pick<FoodsRow, 'serving_size' | 'energy_kcal' | 'protein_g' | 'carbs_g' | 'fat_g'>, amount: number): Nutrients {
  const k = amount / f.serving_size;
  return { energy_kcal: r1(n0(f.energy_kcal) * k), protein_g: r1(n0(f.protein_g) * k), carbs_g: r1(n0(f.carbs_g) * k), fat_g: r1(n0(f.fat_g) * k) };
}

export function sum(list: readonly Partial<Record<keyof Nutrients, number | null>>[]): Nutrients {
  return list.reduce<Nutrients>((a, x) => ({ energy_kcal: r1(a.energy_kcal + n0(x.energy_kcal)), protein_g: r1(a.protein_g + n0(x.protein_g)), carbs_g: r1(a.carbs_g + n0(x.carbs_g)), fat_g: r1(a.fat_g + n0(x.fat_g)) }), ZERO);
}

export const times = (x: Nutrients, k: number): Nutrients => ({ energy_kcal: r1(x.energy_kcal * k), protein_g: r1(x.protein_g * k), carbs_g: r1(x.carbs_g * k), fat_g: r1(x.fat_g * k) });

/** Target in force on a date: the latest one with effective_date ≤ date; null when none (no default diet). */
export function targetOn(targets: readonly NutritionTargetsRow[], date: string): NutritionTargetsRow | null {
  return [...targets].filter((t) => t.deleted_at === null && t.effective_date <= date).sort((a, b) => b.effective_date.localeCompare(a.effective_date))[0] ?? null;
}

export function dayNutrition(entries: readonly NutritionEntriesRow[], date: string): Nutrients & { count: number } {
  const list = entries.filter((e) => e.deleted_at === null && e.local_date === date);
  return { ...sum(list), count: list.length };
}

/** Neutral difference text (no "over/under budget" language, no restriction). */
export function deviationText(actual: number, target: number | null, unit: string): string {
  if (target === null || target === 0) return '';
  const d = r1(actual - target);
  return d === 0 ? 'a céllal megegyezik' : `${d > 0 ? '+' : ''}${String(d).replace('.', ',')} ${unit} a saját célhoz képest`;
}

// ---------------------------------------------------------------- activity & hydration

export const ACTIVITY_KINDS = { steps: 'Lépés', walk: 'Séta', cardio: 'Kardió', other: 'Egyéb' } as const;

export function dayActivity(rows: readonly ActivityEntriesRow[], date: string) {
  const list = rows.filter((r) => r.deleted_at === null && r.local_date === date);
  return {
    steps: list.reduce((n, r) => n + (r.steps ?? 0), 0),
    minutes: list.reduce((n, r) => n + (r.duration_min ?? 0), 0),
    distanceKm: r1(list.reduce((n, r) => n + (r.distance_km ?? 0), 0)),
    byKind: Object.fromEntries((Object.keys(ACTIVITY_KINDS) as (keyof typeof ACTIVITY_KINDS)[]).map((k) => [k, list.filter((r) => r.kind === k).reduce((n, r) => n + (r.duration_min ?? 0), 0)])) as Record<keyof typeof ACTIVITY_KINDS, number>,
    count: list.length,
  };
}

export const hydrationOn = (rows: readonly HydrationEntriesRow[], date: string) => rows.find((r) => r.deleted_at === null && r.local_date === date) ?? null;
