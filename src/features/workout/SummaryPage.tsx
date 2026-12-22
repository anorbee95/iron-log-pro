import { Trophy } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useData } from '@/app/data/DataProvider';
import { useTable } from '@/app/data/useTable';
import { useTrainingContext } from '@/app/data/useWorkout';
import { RIR_VALUES } from '@/data/schema/model';
import type { SessionSetsRow } from '@/data/schema/types.gen';
import type { LoadMode } from '@/domain/exercise/taxonomy';
import type { Rir } from '@/domain/program/types';
import { enteredLoad } from '@/domain/workout/build';
import { canEditSession, recomputeState } from '@/domain/workout/finish';
import { summarizeSession } from '@/domain/workout/summary';
import { formatDate, formatDuration, formatKg, formatNumber, parseDecimal } from '@/lib/format';
import { Button } from '@/ui/components/button';
import { FieldMessage, Input, Select } from '@/ui/components/field';
import { Page } from '@/ui/components/page';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/ui/components/panel';

const STATE_HU = { complete: 'Teljes edzés', partial: 'Részleges edzés', spontaneous: 'Spontán edzés' } as const;
const RECORD_HU = { weight: 'Súlyrekord', e1rm: 'Becsült 1RM rekord', reps: 'Ismétlésrekord' } as const;

const setText = (mode: LoadMode, s: SessionSetsRow) => {
  if (s.status !== 'done') return 'kimaradt';
  const kg = enteredLoad({ loadKg: s.load_kg, addedKg: s.added_kg, assistKg: s.assist_kg }, mode);
  const load = mode === 'bodyweight' ? 'saját testsúly' : kg !== null ? `${mode === 'bodyweight_assisted' ? 'rásegítés ' : mode === 'bodyweight_added' ? '+' : ''}${formatKg(kg)}` : '–';
  return [load, `× ${s.reps ?? '–'}`, s.rir ? `RIR ${s.rir}` : null, s.failed ? 'bukás' : null, s.set_type === 'warmup' ? '(bemelegítés)' : null].filter(Boolean).join(' ');
};

export function SummaryPage() {
  const { sessionId = '' } = useParams();
  const ctx = useTrainingContext();
  const reviews = useTable('session_reviews');
  const [editing, setEditing] = useState(false);
  const summary = useMemo(() => {
    const session = ctx?.sessions.find((s) => s.id === sessionId);
    if (!ctx || !session) return null;
    return { session, data: summarizeSession({ session, exercises: ctx.sesEx, sets: ctx.sets, history: ctx.history, method: ctx.method.config, achievableFor: ctx.achievableFor }) };
  }, [ctx, sessionId]);
  if (!ctx || !reviews) return null;
  if (!summary) return <Page title="Edzés"><p className="text-muted">Ez az edzés nem található.</p><Button asChild variant="secondary" className="self-start"><Link to="/edzes">Vissza</Link></Button></Page>;
  const { session, data } = summary;
  const title = (session.snapshot as { title?: string } | null)?.title ?? 'Edzés';
  const editable = canEditSession(session, new Date());
  const review = reviews.find((r) => r.session_id === session.id);

  return (
    <Page title={title} lead={`${formatDate(new Date(session.started_at))} · ${STATE_HU[session.state]}`}>
      {data.exercises.some((e) => e.records.length) ? (
        <div role="status" className="motion-ring flex items-center gap-3 rounded-[var(--radius-panel)] border border-accent-ink bg-surface px-4 py-3">
          <Trophy aria-hidden className="motion-celebrate size-7 shrink-0 text-accent-ink" />
          <p className="text-[15px]"><span className="font-semibold">Új rekord!</span> {data.exercises.filter((e) => e.records.length).map((e) => `${e.nameHu}: ${e.records.map((r) => RECORD_HU[r].toLowerCase()).join(', ')}`).join('; ')}</p>
        </div>
      ) : null}
      <Panel aria-labelledby="sum-main">
        <PanelHeader><PanelTitle id="sum-main">Összefoglaló</PanelTitle></PanelHeader>
        <PanelBody>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
            <Stat label="Edzésidő" value={data.durationSeconds !== null ? formatDuration(data.durationSeconds) : 'ismeretlen'} />
            <Stat label="Munkasorozat" value={`${data.workSets}${data.missingWorkSets ? ` (${data.missingWorkSets} hiányzik)` : ''}`} />
            <Stat label="Ismétlés" value={String(data.reps)} />
            <Stat label="Volumen" value={formatKg(data.volumeKg)} />
            <Stat label="Mért pihenő" value={data.restKnownCount ? `${formatDuration(data.restKnownSeconds)} (${data.restKnownCount})` : 'nincs mérve'} />
            <Stat label="Ismeretlen pihenő" value={String(data.restUnknownCount)} />
          </dl>
          <p className="mt-3 text-xs text-muted">A volumen a munkasorozatok súly × ismétlés összege (kézisúlyzónál darabonként). Pihenő csak a „Stop” vagy „Kezdés” után mérhető, a többi ismeretlen.</p>
        </PanelBody>
      </Panel>

      <Panel aria-labelledby="sum-ex">
        <PanelHeader><PanelTitle id="sum-ex">Gyakorlatok</PanelTitle></PanelHeader>
        <PanelBody>
          <ul className="flex flex-col divide-y divide-line">
            {data.exercises.map((e) => (
              <li key={e.sessionExerciseId} className="flex flex-col gap-1 py-3">
                <p className="flex items-center gap-2 font-semibold">{e.nameHu}{e.records.length ? <Trophy aria-hidden className="motion-celebrate size-4 text-accent-ink" /> : null}</p>
                <p className="text-sm text-muted">
                  {e.status === 'skipped' ? 'Kimaradt' : `${e.doneWorkSets}/${e.plannedWorkSets} munkasorozat`}
                  {e.best ? ` · legjobb: ${e.best.loadKg !== null ? formatKg(e.best.loadKg) : 'saját testsúly'} × ${e.best.reps}` : ''}
                </p>
                <p className="text-sm text-muted">
                  {e.previousBest ? `Előző (${e.previousBest.date}): ${e.previousBest.loadKg !== null ? formatKg(e.previousBest.loadKg) : 'saját testsúly'} × ${e.previousBest.reps}` : 'Első rögzített alkalom – nincs mihez hasonlítani.'}
                </p>
                {e.records.length ? <p className="text-sm font-semibold">{e.records.map((r) => RECORD_HU[r]).join(', ')}</p> : null}
                {e.next ? <p className="text-sm">Következő alkalomra: {e.next.loadKg !== null ? formatKg(e.next.loadKg) : '–'} – {e.next.reasonHu} <span className="text-muted">(csak javaslat, jóváhagyásra vár)</span></p> : null}
              </li>
            ))}
          </ul>
        </PanelBody>
      </Panel>

      {review ? (
        <Panel aria-labelledby="sum-review">
          <PanelHeader><PanelTitle id="sum-review">Értékelés</PanelTitle></PanelHeader>
          <PanelBody className="text-sm">
            <p>{[review.energy !== null ? `energia ${review.energy}/5` : null, review.sleep_quality !== null ? `alvás ${review.sleep_quality}/5` : null, review.fatigue !== null ? `fáradtság ${review.fatigue}/5` : null, review.wellbeing !== null ? `közérzet ${review.wellbeing}/5` : null].filter(Boolean).join(' · ') || 'Nincs értékelés.'}</p>
            {review.notes ? <p className="mt-2 whitespace-pre-wrap text-muted">{review.notes}</p> : null}
          </PanelBody>
        </Panel>
      ) : null}

      <Panel aria-labelledby="sum-edit">
        <PanelHeader><PanelTitle id="sum-edit">Javítás</PanelTitle></PanelHeader>
        <PanelBody>
          {!editable ? (
            <p className="text-sm text-muted">Lezárt nap: a befejezett edzés csak az elvégzés napján javítható. Visszadátumozott edzés nem rögzíthető.</p>
          ) : editing ? <SessionEditor sessionId={session.id} onDone={() => setEditing(false)} /> : (
            <div className="flex flex-col gap-2">
              <p className="text-sm text-muted">Ma még javíthatod a rögzített sorozatokat.</p>
              <Button variant="secondary" className="self-start" onClick={() => setEditing(true)}>Sorozatok javítása</Button>
            </div>
          )}
        </PanelBody>
      </Panel>
      <Button asChild variant="ghost" className="self-start"><Link to="/edzes">Vissza az edzésekhez</Link></Button>
    </Page>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold text-muted">{label}</dt>
      <dd className="type-display text-2xl tabular-nums">{value}</dd>
    </div>
  );
}

type Edit = { kg: string; reps: string; rir: Rir | ''; failed: boolean; done: boolean };

/** Same-day correction of a finished workout (ILP-06-08). The server rejects any other day as well. */
function SessionEditor({ sessionId, onDone }: { sessionId: string; onDone: () => void }) {
  const { store } = useData();
  const ctx = useTrainingContext();
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const [error, setError] = useState<string | null>(null);
  if (!ctx) return null;
  const session = ctx.sessions.find((s) => s.id === sessionId);
  if (!session) return null;
  const exercises = ctx.sesEx.filter((e) => e.session_id === sessionId && e.deleted_at === null).sort((a, b) => a.ordinal - b.ordinal);
  const modeOf = (id: string) => (((exercises.find((e) => e.id === id)?.snapshot ?? {}) as { loadMode?: LoadMode }).loadMode ?? 'external');
  const edit = (s: SessionSetsRow): Edit => edits[s.id] ?? { kg: (() => { const v = enteredLoad({ loadKg: s.load_kg, addedKg: s.added_kg, assistKg: s.assist_kg }, modeOf(s.session_exercise_id)); return v === null ? '' : formatNumber(v, 3); })(), reps: s.reps === null ? '' : String(s.reps), rir: s.rir ?? '', failed: s.failed, done: s.status === 'done' };

  const save = async () => {
    setError(null);
    if (!canEditSession(session, new Date())) return setError('Lezárt nap: ez az edzés már nem javítható.');
    const changed: SessionSetsRow[] = [];
    for (const [id, e] of Object.entries(edits)) {
      const s = ctx.sets.find((x) => x.id === id);
      if (!s) continue;
      const mode = modeOf(s.session_exercise_id);
      const kg = e.kg.trim() === '' ? null : parseDecimal(e.kg);
      const reps = e.reps.trim() === '' ? null : Number(e.reps);
      if ((e.kg.trim() !== '' && (kg === null || kg < 0)) || (reps !== null && (!Number.isInteger(reps) || reps < 0))) return setError('Hibás súly vagy ismétlésszám.');
      changed.push({
        ...s, status: e.done ? 'done' : 'skipped', reps: e.done ? reps : null, rir: e.done && e.rir !== '' ? e.rir : null, failed: e.done && e.failed,
        load_kg: e.done && mode === 'external' ? kg : null, added_kg: e.done && mode === 'bodyweight_added' ? kg : null, assist_kg: e.done && mode === 'bodyweight_assisted' ? kg : null,
        completed_at: e.done ? (s.completed_at ?? new Date().toISOString()) : null,
      });
    }
    const allSets = ctx.sets.map((s) => changed.find((c) => c.id === s.id) ?? s);
    const state = recomputeState(session, ctx.sesEx, allSets);
    type Item = Parameters<typeof store.putBatch>[0][number];
    const SYNC_KEYS = ['owner_id', 'updated_at', 'device_id', 'client_seq', 'mutation_id', 'revision', 'server_updated_at', 'deleted_at'];
    const strip = (row: object) => Object.fromEntries(Object.entries(row).filter(([k]) => !SYNC_KEYS.includes(k)));
    const items: Item[] = [
      ...changed.map((c): Item => ({ table: 'session_sets', data: strip(c) as never })),
      ...(state !== session.state ? [{ table: 'sessions', data: strip({ ...session, state }) as never } as Item] : []),
    ];
    if (items.length) await store.putBatch(items);
    onDone();
  };

  return (
    <div className="flex flex-col gap-4">
      {exercises.map((ex) => {
        const sets = ctx.sets.filter((s) => s.session_exercise_id === ex.id && s.deleted_at === null).sort((a, b) => a.set_index - b.set_index);
        const mode = modeOf(ex.id);
        const name = (ex.snapshot as { nameHu?: string } | null)?.nameHu ?? ex.exercise_ref;
        return (
          <fieldset key={ex.id} className="flex flex-col gap-2">
            <legend className="mb-1 font-semibold">{name}</legend>
            {sets.map((s, i) => {
              const e = edit(s);
              const set = (p: Partial<Edit>) => setEdits((m) => ({ ...m, [s.id]: { ...e, ...p } }));
              return (
                <div key={s.id} role="group" aria-label={`${name} ${i + 1}. sorozat`} className="grid grid-cols-[auto_1fr_1fr_1fr] items-center gap-2">
                  <label className="flex items-center gap-1 text-sm"><input type="checkbox" className="size-5" checked={e.done} onChange={(ev) => set({ done: ev.target.checked })} aria-label="Teljesítve" />{s.set_type === 'warmup' ? `B${i + 1}` : i + 1}</label>
                  {mode !== 'bodyweight' ? <Input aria-label="Súly (kg)" inputMode="decimal" value={e.kg} disabled={!e.done} onChange={(ev) => set({ kg: ev.target.value })} /> : <span className="text-sm text-muted">saját testsúly</span>}
                  <Input aria-label="Ismétlés" inputMode="numeric" value={e.reps} disabled={!e.done} onChange={(ev) => set({ reps: ev.target.value })} />
                  <Select aria-label="RIR" value={e.rir} disabled={!e.done} onChange={(ev) => set({ rir: ev.target.value as Rir | '' })}>
                    <option value="">RIR –</option>
                    {RIR_VALUES.map((r) => <option key={r} value={r}>RIR {r}</option>)}
                  </Select>
                  <p className="col-span-4 -mt-1 text-xs text-muted">Eredeti: {setText(mode, s)}</p>
                </div>
              );
            })}
          </fieldset>
        );
      })}
      {error ? <FieldMessage tone="danger" role="alert">{error}</FieldMessage> : null}
      <div className="flex gap-2">
        <Button variant="secondary" onClick={onDone}>Mégsem</Button>
        <Button onClick={() => void save()}>Javítás mentése</Button>
      </div>
    </div>
  );
}
