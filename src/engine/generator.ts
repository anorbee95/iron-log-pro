import type { CatalogEntry } from '@/domain/exercise/catalog';
import { isCompatible } from '@/domain/exercise/catalog';
import type { Muscle, Pattern, Requirement } from '@/domain/exercise/taxonomy';
import { MUSCLES } from '@/domain/exercise/taxonomy';
import { newDay, newExercise } from '@/domain/program/edit';
import { estimateDaySeconds } from '@/domain/program/estimate';
import type { GeneratorContext } from '@/domain/profile/generator-context';
import type { PlanConfig, PlanDay } from '@/domain/program/types';
import type { MethodConfig } from './method';

// Local, deterministic plan generator (ILP-05-07). Same inputs → same plan. Offline; no AI.

interface Slot { muscle: Muscle; patterns: Pattern[]; core?: boolean }
const UPPER: Slot[] = [
  { muscle: 'chest', patterns: ['horizontal_push'], core: true }, { muscle: 'upper_back', patterns: ['horizontal_pull'], core: true },
  { muscle: 'front_delts', patterns: ['vertical_push'] }, { muscle: 'lats', patterns: ['vertical_pull'], core: true },
  { muscle: 'side_delts', patterns: ['shoulder_raise'] }, { muscle: 'biceps', patterns: ['elbow_flexion'] }, { muscle: 'triceps', patterns: ['elbow_extension'] },
];
const LOWER: Slot[] = [
  { muscle: 'quads', patterns: ['squat', 'lunge'], core: true }, { muscle: 'hamstrings', patterns: ['hinge'], core: true },
  { muscle: 'glutes', patterns: ['hip_extension', 'lunge'] }, { muscle: 'hamstrings', patterns: ['knee_flexion'] },
  { muscle: 'calves', patterns: ['calf_raise'] }, { muscle: 'abs', patterns: ['core_flexion', 'core_stability'] },
];
const FULL: Slot[] = [
  { muscle: 'quads', patterns: ['squat', 'lunge'], core: true }, { muscle: 'chest', patterns: ['horizontal_push'], core: true },
  { muscle: 'lats', patterns: ['vertical_pull', 'horizontal_pull'], core: true }, { muscle: 'hamstrings', patterns: ['hinge', 'knee_flexion'] },
  { muscle: 'front_delts', patterns: ['vertical_push'] }, { muscle: 'side_delts', patterns: ['shoulder_raise'] }, { muscle: 'abs', patterns: ['core_flexion', 'core_stability'] },
];

export function splitFor(days: number): { label: string; slots: Slot[] }[] {
  const ul = [{ label: 'Felsőtest A', slots: UPPER }, { label: 'Alsótest A', slots: LOWER }, { label: 'Felsőtest B', slots: UPPER }, { label: 'Alsótest B', slots: LOWER }];
  if (days <= 3) return Array.from({ length: Math.max(1, days) }, (_, i) => ({ label: `Teljes test ${String.fromCharCode(65 + i)}`, slots: FULL }));
  if (days === 4) return ul;
  return [...ul, ...Array.from({ length: days - 4 }, (_, i) => ({ label: `Teljes test ${String.fromCharCode(65 + i)}`, slots: FULL }))];
}

export interface GeneratorInput {
  context: GeneratorContext;
  daysPerWeek: number;
  catalog: readonly CatalogEntry[];
  caps: ReadonlySet<Requirement>;
  method: Pick<MethodConfig, 'repMin' | 'repMax' | 'workSets' | 'rirByWeek'>;
  /** Exercise ids with logged history (prefer known movements). */
  withHistory: ReadonlySet<string>;
  /** Muscles with a current recovery concern (fewer sets). */
  recoveryConcern?: ReadonlySet<Muscle>;
  uuid: () => string;
}

export interface GeneratedPlan {
  config: PlanConfig;
  explanations: string[];
  compromises: string[];
}

const maxDifficulty = (exp: GeneratorContext['experience']) => (exp === 'advanced' ? 5 : exp === 'intermediate' ? 4 : 3);

export function generatePlan(i: GeneratorInput): GeneratedPlan {
  const explanations: string[] = [];
  const compromises: string[] = [];
  const prio = new Map(i.context.priorities.map((p) => [p.muscle, p.priority]));
  const usable = i.catalog.filter((e) => !e.pref?.excluded && isCompatible(e, i.caps) && !i.context.avoidPatterns.includes(e.pattern) && e.difficulty <= maxDifficulty(i.context.experience));
  explanations.push(`${usable.length} gyakorlat jöhet szóba (felszerelés, kizárások, kerülendő mozgások és tapasztalat alapján).`);
  const score = (e: CatalogEntry, slot: Slot) =>
    (slot.patterns.indexOf(e.pattern) === 0 ? 20 : 10) + (e.pref?.favorite ? 6 : 0) + (e.pref?.preference ?? 3) - 3 - (e.pref?.discomfort && e.pref.discomfort >= 4 ? 8 : 0)
    + (i.withHistory.has(e.id) ? 4 : 0) + (slot.core && e.loadMode === 'external' ? 2 : 0) - (e.unilateral ? 1 : 0);
  const days: PlanDay[] = [];
  splitFor(i.daysPerWeek).forEach((d, di) => {
    const used = new Set<string>();
    const exercises = [];
    for (const slot of d.slots) {
      const options = usable.filter((e) => e.primaryMuscle === slot.muscle && slot.patterns.includes(e.pattern) && !used.has(e.id))
        // Rotate choices across repeated day types so A and B differ; ties broken by id for determinism.
        .sort((a, b) => score(b, slot) - score(a, slot) || a.id.localeCompare(b.id));
      const pick = options[Math.floor(di / 2) % Math.max(1, Math.min(2, options.length))] ?? options[0];
      if (!pick) { compromises.push(`${d.label}: nincs megfelelő gyakorlat erre: ${MUSCLES[slot.muscle]} – kimarad.`); continue; }
      used.add(pick.id);
      const p = prio.get(slot.muscle) ?? 0;
      let sets = i.method.workSets + (p >= 2 ? 1 : 0);
      if (i.recoveryConcern?.has(slot.muscle)) { sets = Math.max(1, sets - 1); compromises.push(`${d.label}: ${MUSCLES[slot.muscle]} –1 sorozat a regeneráció miatt.`); }
      exercises.push(newExercise(i.uuid, pick.id, { workSets: sets, warmupSets: slot.core ? 1 : 0, repMin: i.method.repMin, repMax: i.method.repMax, targetRir: i.method.rirByWeek[0] ?? '2', restSeconds: slot.core ? 150 : 90 }));
    }
    days.push(newDay(i.uuid, d.label, { exercises }));
  });
  // Time budget: remove non-core accessories from the end, then trim sets, explaining each step.
  const limit = i.context.preferredMinutes;
  if (limit) {
    for (const day of days) {
      const slots = splitFor(i.daysPerWeek)[days.indexOf(day)]?.slots ?? [];
      while (Math.round(estimateDaySeconds(day) / 60) > limit) {
        const k = [...day.exercises.keys()].reverse().find((idx) => !slots.find((s) => s.muscle === i.catalog.find((c) => c.id === day.exercises[idx]?.exerciseRef)?.primaryMuscle)?.core && (prio.get(i.catalog.find((c) => c.id === day.exercises[idx]?.exerciseRef)?.primaryMuscle as Muscle) ?? 0) < 2);
        if (k !== undefined) {
          const removed = day.exercises.splice(k, 1)[0];
          compromises.push(`${day.label}: „${i.catalog.find((c) => c.id === removed?.exerciseRef)?.nameHu}” kimaradt a ${limit} perces időkeret miatt.`);
          continue;
        }
        const big = day.exercises.find((e) => e.workSets > 2);
        if (!big) { compromises.push(`${day.label}: a becsült idő így is meghaladja a ${limit} percet.`); break; }
        big.workSets -= 1;
        compromises.push(`${day.label}: „${i.catalog.find((c) => c.id === big.exerciseRef)?.nameHu}” egy sorozattal kevesebb az időkeret miatt.`);
      }
    }
  }
  explanations.push(`${i.daysPerWeek} edzésnap: ${i.daysPerWeek <= 3 ? 'teljes test' : i.daysPerWeek === 4 ? 'felső/alsó felosztás' : 'felső/alsó + teljes test'}; ${i.method.workSets} munkasorozat, ${i.method.repMin}–${i.method.repMax} ismétlés, kezdő RIR ${i.method.rirByWeek[0] ?? '2'}.`);
  if (prio.size) explanations.push(`Kiemelt izmok +1 sorozatot kapnak: ${[...prio.entries()].filter(([, v]) => v >= 2).map(([m]) => MUSCLES[m]).join(', ') || 'nincs'}.`);
  return { config: { schemaVersion: 1, schedulingMode: 'sequence', days }, explanations, compromises };
}
