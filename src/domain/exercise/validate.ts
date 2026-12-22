import type { ExercisesRow } from '@/data/schema/types.gen';
import { safeHttpsHost } from '@/lib/url';

export type ExerciseDraft = Pick<ExercisesRow, 'name_hu' | 'primary_muscle' | 'secondary_muscles' | 'pattern' | 'equipment_requirements' | 'difficulty' | 'load_mode' | 'unilateral' | 'instructions' | 'common_errors' | 'video_url' | 'variant_group' | 'based_on_ref' | 'image_ref'>;

export function validateExercise(d: ExerciseDraft, existingNames: string[]): Partial<Record<keyof ExerciseDraft, string>> {
  const errors: Partial<Record<keyof ExerciseDraft, string>> = {};
  const name = d.name_hu.trim();
  if (name.length < 2) errors.name_hu = 'Adj meg legalább 2 karakteres nevet.';
  else if (name.length > 120) errors.name_hu = 'A név legfeljebb 120 karakter lehet.';
  else if (existingNames.some((n) => n.localeCompare(name, 'hu', { sensitivity: 'base' }) === 0)) errors.name_hu = 'Már van ilyen nevű gyakorlat.';
  if (d.video_url && !safeHttpsHost(d.video_url)) errors.video_url = 'Csak teljes, https:// kezdetű link adható meg.';
  if (d.secondary_muscles.includes(d.primary_muscle)) errors.secondary_muscles = 'A fő izom nem lehet egyben másodlagos is.';
  return errors;
}
