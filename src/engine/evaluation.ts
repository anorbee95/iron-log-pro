import type { CatalogEntry } from '@/domain/exercise/catalog';
import type { MethodConfig } from './method';
import { comparableSessions, doubleProgression, performanceTrend, type TrendResult } from './progression';
import type { LoggedSet } from './types';

export interface ExerciseEvaluation {
  exerciseRef: string;
  name: string;
  sessions: number;
  sourceSessionIds: string[];
  trend: TrendResult;
  /** Suggested start load for the next cycle: last load, or the progression proposal; null = not enough data. */
  nextStartKg: number | null;
  advice: 'keep' | 'consider_swap' | 'insufficient_data';
  reasonHu: string;
}

export interface CycleEvaluation {
  resolvedPct: number;
  completionPct: number;
  exercises: ExerciseEvaluation[];
  deloadAdvised: boolean;
  insufficientData: boolean;
  notesHu: string[];
}

/** End-of-cycle summary (ILP-05-08): descriptive, source-linked; nothing is activated automatically. */
export function evaluateCycle(input: {
  setsByExercise: ReadonlyMap<string, LoggedSet[]>;
  catalog: readonly CatalogEntry[];
  method: MethodConfig;
  resolvedPct: number;
  completionPct: number;
  achievableFor: (ref: string) => number[];
  planned: ReadonlyMap<string, { prescribedSets: number; repMax: number; targetRir: LoggedSet['targetRir'] }>;
}): CycleEvaluation {
  const exercises: ExerciseEvaluation[] = [];
  for (const [ref, sets] of input.setsByExercise) {
    const sessions = comparableSessions(sets);
    const trend = performanceTrend(sets, input.method);
    const name = input.catalog.find((c) => c.id === ref)?.nameHu ?? ref;
    const plan = input.planned.get(ref);
    if (sessions.length < input.method.preliminaryMinSessions || !plan) {
      exercises.push({ exerciseRef: ref, name, sessions: sessions.length, sourceSessionIds: sessions.map((s) => s.sessionId), trend, nextStartKg: null, advice: 'insufficient_data', reasonHu: 'Kevés összehasonlítható edzés.' });
      continue;
    }
    const prog = doubleProgression({ exerciseRef: ref, history: sets, prescribedSets: plan.prescribedSets, repMax: plan.repMax, targetRir: plan.targetRir, incrementKg: input.method.incrementKg, achievable: input.achievableFor(ref), method: input.method });
    const stagnating = trend.status === 'stable' || trend.status === 'declining';
    exercises.push({
      exerciseRef: ref, name, sessions: sessions.length, sourceSessionIds: sessions.map((s) => s.sessionId), trend,
      nextStartKg: prog.after.loadKg, advice: stagnating && trend.confidence !== 'low' ? 'consider_swap' : 'keep',
      reasonHu: stagnating ? `${trend.reasonHu} Megtartás vagy variánscsere megfontolható.` : trend.reasonHu,
    });
  }
  const declining = exercises.filter((e) => e.trend.status === 'declining').length;
  const insufficientData = exercises.length === 0 || exercises.every((e) => e.advice === 'insufficient_data');
  const notesHu: string[] = [];
  if (insufficientData) notesHu.push('Nincs elég rögzített edzés a ciklus értékeléséhez; a javaslatok óvatosak.');
  if (input.completionPct < 70) notesHu.push(`A tervezett edzések ${input.completionPct} %-a teljesült; a következő ciklusban érdemes a terhelést változatlanul hagyni.`);
  return { resolvedPct: input.resolvedPct, completionPct: input.completionPct, exercises, deloadAdvised: declining >= 2, insufficientData, notesHu };
}
