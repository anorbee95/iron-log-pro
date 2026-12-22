import type { MusclePrioritiesRow, ProfilesRow } from '@/data/schema/types.gen';
import type { Muscle, Pattern } from '@/domain/exercise/taxonomy';

export type Goal = 'hypertrophy' | 'strength' | 'recomposition' | 'fitness';
export const GOALS: Record<Goal, string> = {
  hypertrophy: 'Izomépítés', strength: 'Erőnövelés', recomposition: 'Fogyás melletti izommegőrzés', fitness: 'Általános fittség',
};
export const EXPERIENCE = { beginner: 'Kezdő', intermediate: 'Középhaladó', advanced: 'Haladó' } as const;

/** Inputs the local plan generator (ILP-05-07) consumes; all profile fields are optional. */
export interface GeneratorContext {
  goal: Goal | null;
  experience: keyof typeof EXPERIENCE | null;
  age: number | null;
  preferredMinutes: number | null;
  avoidPatterns: Pattern[];
  limitationsNote: string | null;
  priorities: { muscle: Muscle; priority: number; minSets: number | null; maxSets: number | null }[];
}

export function buildGeneratorContext(profile: ProfilesRow | null, priorities: readonly MusclePrioritiesRow[], currentYear: number): GeneratorContext {
  return {
    goal: (profile?.goal as Goal | null) ?? null,
    experience: profile?.experience ?? null,
    age: profile?.birth_year ? currentYear - profile.birth_year : null,
    preferredMinutes: profile?.preferred_minutes ?? null,
    avoidPatterns: (profile?.avoid_patterns ?? []) as Pattern[],
    limitationsNote: profile?.limitations ?? null,
    priorities: priorities.filter((p) => p.priority > 0).map((p) => ({ muscle: p.muscle_id as Muscle, priority: p.priority, minSets: p.target_min_sets, maxSets: p.target_max_sets })),
  };
}
