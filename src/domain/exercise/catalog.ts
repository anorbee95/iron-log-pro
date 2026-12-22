import type { ExercisePreferencesRow, ExercisesRow } from '@/data/schema/types.gen';
import { SEED_EXERCISES } from './seed';
import { MUSCLES, PATTERNS, type CatalogExercise, type Difficulty, type Implement, type LoadMode, type Muscle, type Pattern, type Requirement } from './taxonomy';

export type ExercisePreference = Pick<ExercisePreferencesRow, 'exercise_ref' | 'favorite' | 'excluded' | 'rating' | 'target_muscle_feel' | 'discomfort' | 'preference' | 'notes'>;

export interface CatalogEntry extends CatalogExercise {
  pref: ExercisePreference | null;
}

/** Custom exercises from the database, mapped to the catalog shape. */
export function fromCustomRow(r: ExercisesRow): CatalogExercise {
  return {
    id: r.id, nameHu: r.name_hu, primaryMuscle: r.primary_muscle as Muscle, secondaryMuscles: r.secondary_muscles as Muscle[],
    pattern: (r.pattern ?? 'core_stability') as Pattern, requires: r.equipment_requirements as Requirement[],
    difficulty: (r.difficulty ?? 2) as Difficulty, loadMode: r.load_mode as LoadMode, implement: implementFor(r),
    unilateral: r.unilateral, variantGroup: r.variant_group, instructions: r.instructions ?? '', commonErrors: r.common_errors ?? '',
    videoUrl: r.video_url, source: 'custom',
  };
}

function implementFor(r: ExercisesRow): Implement {
  if (r.load_mode !== 'external') return 'bodyweight';
  const req = r.equipment_requirements;
  if (req.includes('barbell')) return 'barbell';
  if (req.includes('ez_bar')) return 'ez_bar';
  if (req.includes('dumbbells')) return 'dumbbell';
  if (req.includes('kettlebell')) return 'kettlebell';
  if (req.includes('cable_high') || req.includes('cable_low')) return 'cable';
  return 'machine';
}

export function buildCatalog(custom: readonly ExercisesRow[], prefs: readonly ExercisePreference[]): CatalogEntry[] {
  const byRef = new Map(prefs.map((p) => [p.exercise_ref, p]));
  const live = custom.filter((c) => c.deleted_at === null).map(fromCustomRow);
  return [...SEED_EXERCISES, ...live]
    .map((e) => ({ ...e, pref: byRef.get(e.id) ?? null }))
    .sort((a, b) => a.nameHu.localeCompare(b.nameHu, 'hu'));
}

export const isCompatible = (e: Pick<CatalogExercise, 'requires'>, caps: ReadonlySet<Requirement>) => e.requires.every((r) => caps.has(r));

/** Accent- and case-insensitive Hungarian search key. */
export const searchKey = (s: string) => s.toLocaleLowerCase('hu').normalize('NFD').replace(/\p{Diacritic}/gu, '').trim();

export interface CatalogFilter {
  query?: string;
  muscle?: Muscle | null;
  pattern?: Pattern | null;
  requirement?: Requirement | null;
  maxDifficulty?: Difficulty | null;
  onlyAvailable?: boolean;
  onlyFavorites?: boolean;
  showExcluded?: boolean;
}

export function filterCatalog(entries: readonly CatalogEntry[], f: CatalogFilter, caps: ReadonlySet<Requirement>): CatalogEntry[] {
  const q = f.query ? searchKey(f.query) : '';
  return entries.filter((e) => {
    if (!f.showExcluded && e.pref?.excluded) return false;
    if (f.onlyFavorites && !e.pref?.favorite) return false;
    if (f.onlyAvailable && !isCompatible(e, caps)) return false;
    if (f.muscle && e.primaryMuscle !== f.muscle && !e.secondaryMuscles.includes(f.muscle)) return false;
    if (f.pattern && e.pattern !== f.pattern) return false;
    if (f.requirement && !e.requires.includes(f.requirement)) return false;
    if (f.maxDifficulty && e.difficulty > f.maxDifficulty) return false;
    if (q) {
      const hay = searchKey(`${e.nameHu} ${MUSCLES[e.primaryMuscle]} ${PATTERNS[e.pattern]}`);
      if (!q.split(/\s+/).every((t) => hay.includes(t))) return false;
    }
    return true;
  });
}

/** Exercises the plan generator may choose: compatible with equipment and not excluded (ILP-03-03). */
export const generationCandidates = (entries: readonly CatalogEntry[], caps: ReadonlySet<Requirement>) =>
  entries.filter((e) => !e.pref?.excluded && isCompatible(e, caps));

export interface Substitution {
  entry: CatalogEntry;
  score: number;
  reasons: string[];
}

/**
 * Ranked compatible alternatives (ILP-03-07): same primary muscle and movement pattern first, then load
 * mode, shared secondary muscles and preferences. Incompatible and excluded exercises are never offered.
 * Pure: never modifies plans or history; the caller applies a one-off or permanent swap.
 */
export function rankSubstitutions(target: CatalogExercise, entries: readonly CatalogEntry[], caps: ReadonlySet<Requirement>, limit = 8): Substitution[] {
  const out: Substitution[] = [];
  for (const e of entries) {
    if (e.id === target.id || e.pref?.excluded || !isCompatible(e, caps)) continue;
    const reasons: string[] = [];
    let score = 0;
    if (e.primaryMuscle === target.primaryMuscle) { score += 50; reasons.push(`Ugyanaz a fő izom: ${MUSCLES[e.primaryMuscle]}`); }
    if (e.pattern === target.pattern) { score += 30; reasons.push(`Azonos mozgásminta: ${PATTERNS[e.pattern]}`); }
    if (score === 0) continue;
    if (e.variantGroup && e.variantGroup === target.variantGroup) { score += 8; reasons.push('Ugyanannak a gyakorlatnak egy változata'); }
    if (e.loadMode === target.loadMode) score += 6;
    score += e.secondaryMuscles.filter((m) => target.secondaryMuscles.includes(m)).length * 2;
    if (e.unilateral === target.unilateral) score += 2;
    if (e.pref?.favorite) { score += 5; reasons.push('Kedvenc'); }
    if (e.pref?.preference) score += e.pref.preference - 3;
    if (e.pref?.discomfort && e.pref.discomfort >= 4) { score -= 10; reasons.push('Korábban kényelmetlenséget jeleztél'); }
    out.push({ entry: e, score, reasons });
  }
  return out.sort((a, b) => b.score - a.score || a.entry.nameHu.localeCompare(b.entry.nameHu, 'hu')).slice(0, limit);
}
