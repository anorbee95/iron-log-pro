import type { CatalogEntry } from '@/domain/exercise/catalog';
import type { Requirement } from '@/domain/exercise/taxonomy';
import { ExerciseList } from './ExerciseList';

/** Exercise selection for the plan editor (ILP-04-03): same filters, defaults to the owner's equipment. */
export function ExercisePicker({ entries, caps, onSelect }: { entries: readonly CatalogEntry[]; caps: ReadonlySet<Requirement>; onSelect: (e: CatalogEntry) => void }) {
  return (
    <ExerciseList
      entries={entries}
      caps={caps}
      initial={{ onlyAvailable: true }}
      renderItem={(e, content) => (
        <button type="button" className="flex w-full hover:bg-raised/60" aria-label={`${e.nameHu} kiválasztása`} onClick={() => onSelect(e)}>
          {content}
        </button>
      )}
    />
  );
}
