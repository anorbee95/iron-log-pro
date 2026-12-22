import { ExternalLink, Pencil, Copy, Star, Ban } from 'lucide-react';
import { useMemo } from 'react';
import { Link, useParams } from 'react-router';
import { useData } from '@/app/data/DataProvider';
import { useCatalog } from '@/app/data/useTable';
import { isCompatible, rankSubstitutions, type ExercisePreference } from '@/domain/exercise/catalog';
import { saveExercisePreference } from '@/domain/exercise/preferences';
import { DIFFICULTY, LOAD_MODES, MUSCLES, PATTERNS, REQUIREMENTS } from '@/domain/exercise/taxonomy';
import { cn } from '@/lib/cn';
import { safeHttpsHost } from '@/lib/url';
import { Pictogram } from '@/ui/brand/Pictogram';
import { Button } from '@/ui/components/button';
import { EmptyState } from '@/ui/components/empty-state';
import { Textarea, Toggle } from '@/ui/components/field';
import { Page } from '@/ui/components/page';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/ui/components/panel';

type RatingKey = 'rating' | 'target_muscle_feel' | 'discomfort' | 'preference';
const RATINGS: { key: RatingKey; label: string; low: string; high: string }[] = [
  { key: 'rating', label: 'Összbenyomás', low: 'gyenge', high: 'kiváló' },
  { key: 'target_muscle_feel', label: 'Célizom érzése', low: 'alig', high: 'erősen' },
  { key: 'discomfort', label: 'Kényelmetlenség', low: 'nincs', high: 'erős' },
  { key: 'preference', label: 'Mennyire szeretem', low: 'kerülném', high: 'nagyon' },
];

export function ExerciseDetailPage() {
  const { id } = useParams();
  const catalog = useCatalog();
  const { store } = useData();
  const entry = catalog?.entries.find((e) => e.id === id);
  const subs = useMemo(() => (catalog && entry ? rankSubstitutions(entry, catalog.entries, catalog.caps) : []), [catalog, entry]);

  if (!catalog) return null;
  if (!entry) {
    return (
      <Page title="Gyakorlat">
        <EmptyState title="Ez a gyakorlat nem található" action={<Button asChild variant="secondary"><Link to="/tovabbiak/gyakorlatok">Vissza a listához</Link></Button>}>
          Lehet, hogy törölted, vagy hibás a hivatkozás.
        </EmptyState>
      </Page>
    );
  }

  const existing = catalog.prefs.find((p) => p.exercise_ref === entry.id);
  const savePref = (patch: Partial<ExercisePreference>) => void saveExercisePreference(store, entry.id, patch);
  const host = safeHttpsHost(entry.videoUrl);
  const compatible = isCompatible(entry, catalog.caps);

  return (
    <Page
      title={entry.nameHu}
      actions={entry.source === 'custom'
        ? <Button asChild variant="secondary" size="icon" aria-label="Szerkesztés"><Link to={`/tovabbiak/gyakorlatok/${entry.id}/szerkesztes`}><Pencil /></Link></Button>
        : <Button asChild variant="secondary" size="icon" aria-label="Másolat saját gyakorlatként"><Link to={`/tovabbiak/gyakorlatok/uj?alap=${entry.id}`}><Copy /></Link></Button>}
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel aria-labelledby="ex-about">
          <PanelBody className="flex flex-col gap-4">
            <div className="flex items-start gap-4">
              <Pictogram pattern={entry.pattern} label={`Mozgásminta: ${PATTERNS[entry.pattern]}`} className="size-24 shrink-0 rounded-[var(--radius-panel)] border border-line bg-bg p-2 text-text" />
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                <dt className="text-muted">Fő izom</dt><dd className="font-semibold">{MUSCLES[entry.primaryMuscle]}</dd>
                <dt className="text-muted">Másodlagos</dt><dd>{entry.secondaryMuscles.map((m) => MUSCLES[m]).join(', ') || '–'}</dd>
                <dt className="text-muted">Mozgás</dt><dd>{PATTERNS[entry.pattern]}</dd>
                <dt className="text-muted">Eszköz</dt><dd>{entry.requires.map((r) => REQUIREMENTS[r]).join(', ') || 'Eszköz nélkül'}</dd>
                <dt className="text-muted">Terhelés</dt><dd>{LOAD_MODES[entry.loadMode]}{entry.unilateral ? ', egyoldalas' : ''}</dd>
                <dt className="text-muted">Nehézség</dt><dd>{DIFFICULTY[entry.difficulty]}</dd>
              </dl>
            </div>
            {!compatible ? <p className="text-sm text-warning">A megadott felszereléseddel ez a gyakorlat most nem végezhető el.</p> : null}
            <section aria-labelledby="ex-about">
              <h2 id="ex-about" className="type-title mb-1 text-lg">Végrehajtás</h2>
              <p className="max-w-prose text-[15px] leading-relaxed">{entry.instructions || 'Nincs leírás.'}</p>
            </section>
            <section aria-labelledby="ex-errors">
              <h2 id="ex-errors" className="type-title mb-1 text-lg">Gyakori hibák</h2>
              <p className="max-w-prose text-[15px] leading-relaxed text-muted">{entry.commonErrors || 'Nincs megadva.'}</p>
            </section>
            {host ? (
              <a href={entry.videoUrl ?? undefined} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 self-start text-sm font-semibold text-accent-ink underline underline-offset-4">
                Videó megnyitása ({host}) <ExternalLink aria-hidden className="size-4" />
              </a>
            ) : null}
            {entry.source === 'custom' ? <p className="text-xs text-muted">A módosítás csak a jövőbeli használatot érinti; a már rögzített edzések a mentéskori állapotot őrzik.</p> : null}
          </PanelBody>
        </Panel>

        <Panel aria-labelledby="ex-prefs">
          <PanelHeader><PanelTitle id="ex-prefs">Saját beállítások</PanelTitle></PanelHeader>
          <PanelBody className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              <Toggle label="Kedvenc" checked={Boolean(existing?.favorite)} onChange={(v) => savePref({ favorite: v })} />
              <Toggle label="Kizárva" checked={Boolean(existing?.excluded)} onChange={(v) => savePref({ excluded: v })} />
            </div>
            {existing?.excluded ? <p className="flex items-center gap-2 text-sm text-muted"><Ban aria-hidden className="size-4" />A tervgenerátor és a csereajánlatok nem javasolják.</p> : null}
            {RATINGS.map((r) => (
              <RatingRow key={r.key} label={r.label} low={r.low} high={r.high} value={existing?.[r.key] ?? null} onChange={(v) => savePref({ [r.key]: v })} />
            ))}
            <label className="flex flex-col gap-1 text-sm font-semibold">
              Jegyzet
              <Textarea defaultValue={existing?.notes ?? ''} key={existing?.id ?? 'new'} onBlur={(e) => { const v = e.target.value.trim() || null; if (v !== (existing?.notes ?? null)) savePref({ notes: v }); }} />
            </label>
            <p className="text-xs text-muted">Az értékelés szubjektív visszajelzés, nem orvosi megítélés.</p>
          </PanelBody>
        </Panel>
      </div>

      <Panel aria-labelledby="ex-subs">
        <PanelHeader><PanelTitle id="ex-subs">Kompatibilis alternatívák</PanelTitle></PanelHeader>
        <PanelBody>
          {subs.length === 0 ? <p className="text-[15px] text-muted">A felszereléseddel nincs megfelelő alternatíva.</p> : (
            <ol className="flex flex-col gap-2">
              {subs.map((s) => (
                <li key={s.entry.id}>
                  <Link to={`/tovabbiak/gyakorlatok/${s.entry.id}`} className="flex items-center gap-3 rounded-[var(--radius-control)] border border-line p-2 hover:bg-raised/60">
                    <Pictogram pattern={s.entry.pattern} className="size-9 shrink-0 text-muted" />
                    <span className="min-w-0">
                      <span className="flex items-center gap-1 font-semibold">{s.entry.nameHu}{s.entry.pref?.favorite ? <Star aria-label="Kedvenc" className="size-3.5 fill-current text-accent-ink" /> : null}</span>
                      <span className="block text-xs text-muted">{s.reasons.join(' · ')}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </PanelBody>
      </Panel>
    </Page>
  );
}

function RatingRow({ label, low, high, value, onChange }: { label: string; low: string; high: string; value: number | null; onChange: (v: number | null) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-col gap-1">
      <span className="text-sm font-semibold">{label}</span>
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} (${n === 1 ? low : n === 5 ? high : n})`}
            onClick={() => onChange(value === n ? null : n)}
            className={cn('size-11 rounded-[var(--radius-control)] border text-sm font-semibold', value === n ? 'border-accent-ink bg-raised text-text' : 'border-line text-muted')}>
            {n}
          </button>
        ))}
      </div>
      <span className="flex justify-between text-xs text-muted"><span>1 = {low}</span><span>5 = {high}</span></span>
    </div>
  );
}
