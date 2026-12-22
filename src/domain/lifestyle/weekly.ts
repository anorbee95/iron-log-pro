import type { ActivityEntriesRow, BodyMeasurementsRow, HydrationEntriesRow, NutritionEntriesRow, NutritionTargetsRow, SessionReviewsRow, WeightEntriesRow } from '@/data/schema/types.gen';
import { CIRCUMFERENCES } from '@/domain/body/body';
import { bodyweightOn, workSets, type Dataset } from '@/domain/stats/dataset';
import { e1rm } from '@/engine/strength';
import { formatKg, formatNumber } from '@/lib/format';
import { dayNutrition, targetOn } from './lifestyle';

// Physical and weekly lifestyle summary (ILP-08-09). Figures are shown side by side; nothing here
// claims a cause or that muscle was kept or lost. Missing data is named as missing.

export const NO_CAUSALITY = 'Az adatok egymás mellett jelennek meg: ok-okozati kapcsolatot, illetve izomtömeg megtartását vagy vesztését nem állapítják meg.';

const r1 = (v: number) => Math.round(v * 10) / 10;
const mean = (xs: number[]) => (xs.length ? r1(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
const datesOf = (start: string) => Array.from({ length: 7 }, (_, i) => new Date(Date.parse(`${start}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10));

export interface StrengthLine { exerciseRef: string; nameHu: string; e1rmKg: number; previousKg: number | null; relative: number | null }

export interface WeeklyLifestyle {
  weight: { entries: number; avg: number | null; previousAvg: number | null; change: number | null };
  measurement: { latest: BodyMeasurementsRow | null; previous: BodyMeasurementsRow | null };
  activity: { steps: number; minutes: number; daysLogged: number };
  hydration: { avgMl: number | null; daysLogged: number };
  nutrition: { daysLogged: number; avgKcal: number | null; avgProtein: number | null; targetKcal: number | null; targetProtein: number | null };
  recovery: { reviews: number; energy: number | null; fatigue: number | null; sleepQuality: number | null; sleepHours: number | null };
  strength: StrengthLine[];
  lines: string[];
}

export function weeklyLifestyle(input: {
  week: { start: string; end: string };
  weights: readonly WeightEntriesRow[];
  measurements: readonly BodyMeasurementsRow[];
  activity: readonly ActivityEntriesRow[];
  hydration: readonly HydrationEntriesRow[];
  nutrition: readonly NutritionEntriesRow[];
  targets: readonly NutritionTargetsRow[];
  reviews: readonly SessionReviewsRow[];
  ds: Dataset;
}): WeeklyLifestyle {
  const { week } = input;
  const days = datesOf(week.start);
  const prevDays = datesOf(new Date(Date.parse(`${week.start}T00:00:00Z`) - 7 * 86_400_000).toISOString().slice(0, 10));
  const live = <T extends { deleted_at: string | null }>(r: readonly T[]) => r.filter((x) => x.deleted_at === null);
  const w = live(input.weights);
  const inW = w.filter((x) => days.includes(x.local_date)).map((x) => x.kg);
  const inPrev = w.filter((x) => prevDays.includes(x.local_date)).map((x) => x.kg);
  const avg = mean(inW);
  const previousAvg = mean(inPrev);
  const ms = live(input.measurements).filter((m) => m.local_date <= week.end).sort((a, b) => b.local_date.localeCompare(a.local_date));
  const act = live(input.activity).filter((a) => days.includes(a.local_date));
  const hyd = live(input.hydration).filter((h) => days.includes(h.local_date));
  const nutDays = days.map((d) => dayNutrition(input.nutrition, d)).filter((d) => d.count > 0);
  const target = targetOn(input.targets, week.end);
  const sessionIds = new Set(input.ds.sessions.filter((s) => days.includes(s.date)).map((s) => s.id));
  const revs = live(input.reviews).filter((r) => sessionIds.has(r.session_id));
  const nums = (k: 'energy' | 'fatigue' | 'sleep_quality' | 'sleep_hours') => revs.map((r) => r[k]).filter((v): v is number => v !== null);

  const best = new Map<string, StrengthLine>();
  const prevBest = new Map<string, number>();
  for (const s of input.ds.sessions) {
    for (const e of s.exercises) {
      if (e.loadMode !== 'external') continue;
      const v = Math.max(0, ...workSets(e).filter((x) => !x.failed).map((x) => (x.loadKg && x.reps ? (e1rm(x.loadKg, x.reps) ?? 0) : 0)));
      if (!v) continue;
      if (s.date < week.start) prevBest.set(e.exerciseRef, Math.max(prevBest.get(e.exerciseRef) ?? 0, v));
      else if (days.includes(s.date) && v > (best.get(e.exerciseRef)?.e1rmKg ?? 0)) {
        const bw = bodyweightOn(input.ds.weights, s.date);
        best.set(e.exerciseRef, { exerciseRef: e.exerciseRef, nameHu: e.nameHu, e1rmKg: r1(v), previousKg: null, relative: bw ? Math.round((v / bw) * 100) / 100 : null });
      }
    }
  }
  const strength = [...best.values()].map((b) => ({ ...b, previousKg: prevBest.has(b.exerciseRef) ? r1(prevBest.get(b.exerciseRef) ?? 0) : null }));

  const res: Omit<WeeklyLifestyle, 'lines'> = {
    weight: { entries: inW.length, avg, previousAvg, change: avg !== null && previousAvg !== null ? r1(avg - previousAvg) : null },
    measurement: { latest: ms[0] ?? null, previous: ms[1] ?? null },
    activity: { steps: act.reduce((n, a) => n + (a.steps ?? 0), 0), minutes: act.reduce((n, a) => n + (a.duration_min ?? 0), 0), daysLogged: new Set(act.map((a) => a.local_date)).size },
    hydration: { avgMl: hyd.length ? Math.round(hyd.reduce((n, h) => n + h.daily_ml, 0) / hyd.length) : null, daysLogged: hyd.length },
    nutrition: { daysLogged: nutDays.length, avgKcal: mean(nutDays.map((d) => d.energy_kcal)), avgProtein: mean(nutDays.map((d) => d.protein_g)), targetKcal: target?.energy_kcal ?? null, targetProtein: target?.protein_g ?? null },
    recovery: { reviews: revs.length, energy: mean(nums('energy')), fatigue: mean(nums('fatigue')), sleepQuality: mean(nums('sleep_quality')), sleepHours: mean(nums('sleep_hours')) },
    strength,
  };
  const na = 'nincs adat';
  const m = res.measurement;
  const lines = [
    `Testsúly: ${res.weight.avg === null ? na : `heti átlag ${formatKg(res.weight.avg)} (${res.weight.entries} mérés)`}${res.weight.change !== null ? `, előző héthez képest ${res.weight.change > 0 ? '+' : ''}${formatNumber(res.weight.change, 1)} kg` : ''}`,
    `Testméret: ${m.latest ? `${m.latest.local_date}: ${CIRCUMFERENCES.map((c) => `${c.label.toLowerCase()} ${m.latest?.[c.key] ?? '–'}`).join(', ')} cm${m.previous ? ` (előző: ${m.previous.local_date})` : ''}` : na}`,
    `Aktivitás: ${res.activity.daysLogged ? `${res.activity.steps} lépés, ${res.activity.minutes} perc (${res.activity.daysLogged} nap rögzítve)` : na}`,
    `Folyadék: ${res.hydration.avgMl === null ? na : `átlag ${res.hydration.avgMl} ml/nap (${res.hydration.daysLogged} nap)`}`,
    `Táplálkozás: ${res.nutrition.daysLogged ? `átlag ${formatNumber(res.nutrition.avgKcal ?? 0, 0)} kcal, ${formatNumber(res.nutrition.avgProtein ?? 0, 0)} g fehérje (${res.nutrition.daysLogged} rögzített nap)${res.nutrition.targetKcal ? `; saját cél ${res.nutrition.targetKcal} kcal` : ''}` : na}`,
    `Regeneráció: ${res.recovery.reviews ? `${res.recovery.reviews} értékelés; energia ${res.recovery.energy ?? '–'}, fáradtság ${res.recovery.fatigue ?? '–'}, alvásminőség ${res.recovery.sleepQuality ?? '–'}` : na}`,
    `Erő (becsült 1RM): ${res.strength.length ? res.strength.map((s) => `${s.nameHu} ${formatKg(s.e1rmKg)}${s.previousKg !== null ? ` (korábbi csúcs ${formatKg(s.previousKg)})` : ''}${s.relative !== null ? `, ${formatNumber(s.relative, 2)}× testsúly` : ''}`).join('; ') : na}`,
    NO_CAUSALITY,
  ];
  return { ...res, lines };
}
