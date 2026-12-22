import type { ProfilesRow } from '@/data/schema/types.gen';

export type ProfileFields = Pick<ProfilesRow, 'height_cm' | 'birth_year' | 'experience' | 'goal' | 'target_weight_kg' | 'target_date' | 'weight_milestones' | 'limitations' | 'avoid_patterns' | 'preferred_minutes' | 'timezone'>;

export function validateProfile(p: ProfileFields, year: number): string[] {
  const e: string[] = [];
  if (p.height_cm !== null && (p.height_cm < 100 || p.height_cm > 250)) e.push('A magasság 100 és 250 cm között legyen.');
  if (p.birth_year !== null && (p.birth_year < year - 100 || p.birth_year > year - 14)) e.push('Érvénytelen születési év.');
  if (p.target_weight_kg !== null && (p.target_weight_kg < 30 || p.target_weight_kg > 300)) e.push('A céltestsúly 30 és 300 kg között legyen.');
  if (p.preferred_minutes !== null && (p.preferred_minutes < 10 || p.preferred_minutes > 300)) e.push('Az edzésidő 10 és 300 perc között legyen.');
  return e;
}
