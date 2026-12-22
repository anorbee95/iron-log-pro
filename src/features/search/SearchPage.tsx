import { useState } from 'react';
import { Link } from 'react-router';
import { usePlans } from '@/app/data/usePlans';
import { useCatalog } from '@/app/data/useTable';
import { searchKey } from '@/domain/exercise/catalog';
import { Input } from '@/ui/components/field';
import { ExerciseList } from '@/features/exercises/ExerciseList';
import { Page } from '@/ui/components/page';

/** Global search over plans and exercises (ILP-03-04). */
export function SearchPage() {
  const catalog = useCatalog();
  const plans = usePlans();
  const [q, setQ] = useState('');
  const key = searchKey(q);
  const planHits = key ? (plans?.views ?? []).filter((v) => searchKey(`${v.program.name} ${v.config?.days.map((d) => d.label).join(' ') ?? ''}`).includes(key)) : [];
  return (
    <Page title="Keresés">
      <section aria-labelledby="s-plans" className="flex flex-col gap-2">
        <h2 id="s-plans" className="type-title text-lg">Edzéstervek</h2>
        <Input type="search" aria-label="Keresés a tervek között" placeholder="Terv vagy nap neve" value={q} onChange={(e) => setQ(e.target.value)} />
        {key ? (planHits.length ? <ul className="divide-y divide-line rounded-[var(--radius-panel)] border border-line bg-surface">{planHits.map((v) => <li key={v.program.id}><Link className="block px-3 py-3 font-semibold" to={`/edzesterv/${v.program.id}`}>{v.program.name}</Link></li>)}</ul> : <p className="text-sm text-muted">Nincs ilyen nevű terv.</p>) : null}
      </section>
      <h2 className="type-title text-lg">Gyakorlatok</h2>
      {catalog ? <ExerciseList entries={catalog.entries} caps={catalog.caps} renderItem={(e, c) => <Link to={`/tovabbiak/gyakorlatok/${e.id}`} className="flex hover:bg-raised/60">{c}</Link>} /> : null}
    </Page>
  );
}
