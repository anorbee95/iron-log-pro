import type { BodyMeasurementsRow, InterruptionsRow, WeightEntriesRow } from '@/data/schema/types.gen';

// Bodyweight, measurements, photos and training breaks (ILP-08-01…04, 08-06). Only what was measured
// is shown as a fact: no interpolation, no BMI, no prescriptions.

const day = (s: string) => Date.parse(`${s}T00:00:00Z`);
const addDays = (s: string, n: number) => new Date(day(s) + n * 86_400_000).toISOString().slice(0, 10);
const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;

export interface WeightPoint { date: string; kg: number; avg7: number | null; avgCount: number }

/**
 * Entries in date order with an optional 7-day average: the mean of the REAL entries in the 7 days
 * ending on that date (no interpolation); shown only when at least 3 entries fall in the window.
 */
export function weightSeries(rows: readonly WeightEntriesRow[]): WeightPoint[] {
  const live = rows.filter((r) => r.deleted_at === null).sort((a, b) => a.local_date.localeCompare(b.local_date));
  return live.map((r) => {
    const win = live.filter((x) => x.local_date <= r.local_date && x.local_date > addDays(r.local_date, -7));
    return { date: r.local_date, kg: r.kg, avg7: win.length >= 3 ? r2(win.reduce((n, x) => n + x.kg, 0) / win.length) : null, avgCount: win.length };
  });
}

export interface Milestone { id: string; label: string; kg: number; date: string | null }

export function parseMilestones(v: unknown): Milestone[] {
  if (!Array.isArray(v)) return [];
  return v.filter((m): m is Milestone => !!m && typeof m === 'object' && typeof (m as Milestone).kg === 'number' && typeof (m as Milestone).label === 'string');
}

/** Goal progress as plain numbers; the direction comes from the first entry vs the goal. */
export function goalProgress(series: readonly WeightPoint[], targetKg: number | null, milestones: readonly Milestone[]) {
  const first = series[0];
  const last = series.at(-1);
  if (!first || !last) return { first: null, last: null, remainingKg: null, reached: milestones.map((m) => ({ ...m, reached: false })) };
  const down = targetKg !== null ? targetKg < first.kg : true;
  const hit = (kg: number) => series.some((p) => (down ? p.kg <= kg : p.kg >= kg));
  return {
    first, last, remainingKg: targetKg === null ? null : r1(last.kg - targetKg),
    reached: milestones.map((m) => ({ ...m, reached: (m.kg < first.kg) === down ? hit(m.kg) : false })),
  };
}

/** Weekly weigh-in reminder (in-app only): due from the chosen ISO weekday until an entry this week. */
export function weighInDue(rows: readonly WeightEntriesRow[], today: string, weekday: number | null): boolean {
  if (weekday === null) return false;
  const iso = ((new Date(day(today)).getUTCDay() + 6) % 7) + 1;
  if (iso < weekday) return false;
  const monday = addDays(today, -(iso - 1));
  return !rows.some((r) => r.deleted_at === null && r.local_date >= monday && r.local_date <= today);
}

// ---------------------------------------------------------------- measurements

export const CIRCUMFERENCES = [
  { key: 'waist_cm', label: 'Derék', guide: 'A köldök magasságában, kilégzés után, a has behúzása nélkül.' },
  { key: 'chest_cm', label: 'Mellkas', guide: 'A mellbimbók vonalában, vízszintesen, nyugodt légzésnél.' },
  { key: 'hip_cm', label: 'Csípő', guide: 'A far legszélesebb pontján, összezárt lábbal.' },
  { key: 'arm_cm', label: 'Kar', guide: 'A felkar legvastagabb pontján, lazán leengedett karral; mindig ugyanazon az oldalon.' },
  { key: 'thigh_cm', label: 'Comb', guide: 'A comb legvastagabb pontján, terhelés nélkül; mindig ugyanazon az oldalon.' },
] as const;
export type CircKey = (typeof CIRCUMFERENCES)[number]['key'];

/** Manual composition values come from a scale or device: always labelled as the device's estimate. */
export const COMPOSITION = [
  { key: 'fat_pct', label: 'Testzsír', unit: '%' },
  { key: 'muscle_kg', label: 'Izomtömeg', unit: 'kg' },
] as const;

export interface MeasurementDraft { date: string; values: Partial<Record<CircKey | 'fat_pct' | 'muscle_kg', number | null>> }

/** A full measurement needs every fixed circumference; otherwise it stays a local draft (spec 6.x). */
export function missingCircumferences(d: MeasurementDraft): CircKey[] {
  return CIRCUMFERENCES.filter((c) => typeof d.values[c.key] !== 'number' || (d.values[c.key] ?? 0) <= 0).map((c) => c.key);
}

export function compareMeasurements(a: BodyMeasurementsRow, b: BodyMeasurementsRow) {
  return [...CIRCUMFERENCES, ...COMPOSITION].map((f) => {
    const x = a[f.key];
    const y = b[f.key];
    return { key: f.key, label: f.label, from: x, to: y, diff: x !== null && y !== null ? r1(y - x) : null };
  });
}

// ---------------------------------------------------------------- photos

export const PHOTO_VIEWS = { front: 'Elölről', side: 'Oldalról', back: 'Hátulról' } as const;
export type PhotoView = keyof typeof PHOTO_VIEWS;
export const PHOTO_GUIDE = 'Mindig ugyanott, ugyanolyan fényben, ugyanabban a ruhában készüljön, a fényképezőgép mellmagasságban, kb. 2–3 méterről. Laza, természetes testtartás; a nézetek: elölről, oldalról, hátulról.';
export const MAX_PHOTO_EDGE = 1600;

/** Target size for the optimised copy: longest edge ≤ 1600 px, never upscaled. */
export function fitSize(width: number, height: number, max = MAX_PHOTO_EDGE): { width: number; height: number } {
  const s = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * s)), height: Math.max(1, Math.round(height * s)) };
}

/** Pair the photos of two dates by view; a missing side is reported, never substituted. */
export function pairPhotos<T extends { local_date: string; view: PhotoView }>(photos: readonly T[], dateA: string, dateB: string, view: PhotoView): { a: T | null; b: T | null } {
  const pick = (d: string) => photos.find((p) => p.local_date === d && p.view === view) ?? null;
  return { a: pick(dateA), b: pick(dateB) };
}

// ---------------------------------------------------------------- breaks

export const BREAK_KINDS = { illness: 'Betegség', vacation: 'Szabadság', other: 'Egyéb' } as const;

/** The most recent break that ended in the last 28 days or is still running: context for returning. */
export function recentBreak(rows: readonly InterruptionsRow[], today: string): InterruptionsRow | null {
  const live = rows.filter((r) => r.deleted_at === null && r.start_date <= today).sort((a, b) => b.start_date.localeCompare(a.start_date));
  return live.find((r) => r.end_date === null || (r.end_date <= today && r.end_date >= addDays(today, -28)) || r.end_date >= today) ?? null;
}
