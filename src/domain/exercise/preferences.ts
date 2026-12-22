import type { LocalStore } from '@/data/local/store';
import type { ExercisePreference } from './catalog';

const queues = new WeakMap<LocalStore, Map<string, Promise<unknown>>>();
const BASE: Omit<ExercisePreference, 'exercise_ref'> = { favorite: false, excluded: false, rating: null, target_muscle_feel: null, discomfort: null, preference: null, notes: null };

/**
 * Upserts the single preference row of an exercise. Writes for the same exercise are serialised and
 * always re-read the stored row, so rapid taps never create duplicate rows (unique per owner + exercise).
 */
export function saveExercisePreference(store: LocalStore, exerciseRef: string, patch: Partial<Omit<ExercisePreference, 'exercise_ref'>>): Promise<unknown> {
  let perStore = queues.get(store);
  if (!perStore) {
    perStore = new Map();
    queues.set(store, perStore);
  }
  const prev = perStore.get(exerciseRef) ?? Promise.resolve();
  const next = prev.catch(() => undefined).then(async () => {
    const existing = (await store.list('exercise_preferences')).find((p) => p.exercise_ref === exerciseRef);
    return store.put('exercise_preferences', { ...BASE, ...(existing ?? {}), ...patch, exercise_ref: exerciseRef } as never);
  });
  perStore.set(exerciseRef, next);
  return next;
}
