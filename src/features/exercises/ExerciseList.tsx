import { ChevronRight, Star } from 'lucide-react';
import { useMemo, useState } from 'react';
import { filterCatalog, type CatalogEntry, type CatalogFilter } from '@/domain/exercise/catalog';
import { DIFFICULTY, MUSCLES, PATTERNS, REQUIREMENTS, type Difficulty, type Muscle, type Pattern, type Requirement } from '@/domain/exercise/taxonomy';
import { Pictogram } from '@/ui/brand/Pictogram';
import { EmptyState } from '@/ui/components/empty-state';
import { Input, Select, Toggle } from '@/ui/components/field';
import { Button } from '@/ui/components/button';

interface Props {
  entries: readonly CatalogEntry[];
  caps: ReadonlySet<Requirement>;
  /** Renders each row's action: a link in the catalog, a select button in the picker. */
  renderItem: (e: CatalogEntry, content: React.ReactNode) => React.ReactNode;
  initial?: CatalogFilter;
}

const sortedOptions = <K extends string>(rec: Record<K, string>) => (Object.entries(rec) as [K, string][]).sort((a, b) => a[1].localeCompare(b[1], 'hu'));

/** Offline search + combined filters over the exercise catalog (ILP-03-04). */
export function ExerciseList({ entries, caps, renderItem, initial }: Props) {
  const [f, setF] = useState<CatalogFilter>({ onlyAvailable: false, ...initial });
  const results = useMemo(() => filterCatalog(entries, f, caps), [entries, f, caps]);
  const set = (patch: Partial<CatalogFilter>) => setF((prev) => ({ ...prev, ...patch }));
  const active = Boolean(f.query || f.muscle || f.pattern || f.requirement || f.maxDifficulty || f.onlyAvailable || f.onlyFavorites || f.showExcluded);

  return (
    <div className="flex flex-col gap-3">
      <Input type="search" aria-label="Keresés a gyakorlatok között" placeholder="Keresés név, izom vagy mozgás szerint" value={f.query ?? ''} onChange={(e) => set({ query: e.target.value })} />
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Select aria-label="Izom" value={f.muscle ?? ''} onChange={(e) => set({ muscle: (e.target.value || null) as Muscle | null })}>
          <option value="">Minden izom</option>
          {sortedOptions(MUSCLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
        <Select aria-label="Mozgásminta" value={f.pattern ?? ''} onChange={(e) => set({ pattern: (e.target.value || null) as Pattern | null })}>
          <option value="">Minden mozgás</option>
          {sortedOptions(PATTERNS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
        <Select aria-label="Felszerelés" value={f.requirement ?? ''} onChange={(e) => set({ requirement: (e.target.value || null) as Requirement | null })}>
          <option value="">Bármilyen eszköz</option>
          {sortedOptions(REQUIREMENTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
        <Select aria-label="Legfeljebb nehézség" value={f.maxDifficulty ?? ''} onChange={(e) => set({ maxDifficulty: (Number(e.target.value) || null) as Difficulty | null })}>
          <option value="">Bármilyen nehézség</option>
          {(Object.entries(DIFFICULTY) as [string, string][]).map(([k, v]) => <option key={k} value={k}>Legfeljebb: {v}</option>)}
        </Select>
      </div>
      <div className="flex flex-wrap gap-2">
        <Toggle label="Csak a saját eszközeimmel" checked={Boolean(f.onlyAvailable)} onChange={(v) => set({ onlyAvailable: v })} />
        <Toggle label="Kedvencek" checked={Boolean(f.onlyFavorites)} onChange={(v) => set({ onlyFavorites: v })} />
        <Toggle label="Kizártak is" checked={Boolean(f.showExcluded)} onChange={(v) => set({ showExcluded: v })} />
      </div>
      <p className="text-sm text-muted" aria-live="polite">{results.length} gyakorlat</p>
      {results.length === 0 ? (
        <EmptyState title="Nincs a szűrésnek megfelelő gyakorlat" action={active ? <Button variant="secondary" onClick={() => setF({})}>Szűrők törlése</Button> : undefined}>
          {f.onlyAvailable && caps.size === 0 ? 'Még nincs felszerelés megadva, ezért csak eszköz nélküli gyakorlat jöhet szóba. Állítsd be a felszerelésed.' : 'Próbálj kevesebb szűrőt vagy más keresőszót.'}
        </EmptyState>
      ) : (
        <ul className="overflow-hidden rounded-[var(--radius-panel)] border border-line bg-surface">
          {results.map((e) => (
            <li key={e.id} className="border-b border-line last:border-b-0">
              {renderItem(e, (
                <span className="flex min-h-16 w-full items-center gap-3 px-3 py-2 text-left">
                  <Pictogram pattern={e.pattern} className="size-10 shrink-0 text-muted" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 font-semibold">
                      <span className="truncate">{e.nameHu}</span>
                      {e.pref?.favorite ? <Star aria-label="Kedvenc" className="size-4 shrink-0 fill-current text-accent-ink" /> : null}
                    </span>
                    <span className="block truncate text-sm text-muted">
                      {MUSCLES[e.primaryMuscle]} · {e.requires.length ? e.requires.map((r) => REQUIREMENTS[r]).join(', ') : 'Eszköz nélkül'}
                      {e.pref?.excluded ? ' · Kizárva' : ''}{e.source === 'custom' ? ' · Saját' : ''}
                    </span>
                  </span>
                  <ChevronRight aria-hidden className="size-5 shrink-0 text-muted" />
                </span>
              ))}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
