import { InfoLink } from '@/features/knowledge/InfoLink';
import { useMemo, useState } from 'react';
import { useData } from '@/app/data/DataProvider';
import { useCycles } from '@/app/data/useCycles';
import { useCatalog, useTable } from '@/app/data/useTable';
import type { MacrocyclesRow, MesocyclesRow } from '@/data/schema/types.gen';
import { achievableForExercise } from '@/domain/equipment/inventory';
import { CycleError, saveMacrocycle, setCycleStatus, startMesocycle, type Milestone } from '@/domain/program/cycle-repo';
import { activeMethod } from '@/domain/program/method-repo';
import { configOf } from '@/domain/program/repository';
import { toLoggedSets } from '@/domain/workout/logged';
import { planCycleWeeks } from '@/engine/cycle';
import { evaluateCycle } from '@/engine/evaluation';
import { methodConfigSchema } from '@/engine/method';
import { formatDate, formatKg, toLocalDate } from '@/lib/format';
import { Button } from '@/ui/components/button';
import { EmptyState } from '@/ui/components/empty-state';
import { FieldMessage, Input, Select, Textarea } from '@/ui/components/field';
import { Page } from '@/ui/components/page';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/ui/components/panel';

const uuid = () => crypto.randomUUID();
const STATUS = { planned: 'Tervezett', active: 'Fut', paused: 'Szüneteltetve', completed: 'Lezárva', cancelled: 'Megszakítva' } as const;
const d = (s: string | null) => (s ? formatDate(new Date(`${s}T12:00:00Z`)) : '–');

export function CyclesPage() {
  const data = useCycles();
  const methods = useTable('method_profiles');
  const { store } = useData();
  const [error, setError] = useState<string | null>(null);
  const [macroId, setMacroId] = useState<string>('');
  if (!data || !methods) return null;
  const { running, progress, plans, cycles, macros } = data;
  const method = activeMethod(methods);
  const today = toLocalDate(new Date());
  const active = plans.active;

  const start = async () => {
    setError(null);
    if (!active?.version) return setError('Előbb aktiválj egy edzéstervet.');
    try {
      await startMesocycle(store, { programVersionId: active.version.id, macrocycleId: macroId || null, method: method.config, today, uuid });
    } catch (e) {
      setError(e instanceof CycleError ? e.message : 'A ciklus indítása nem sikerült.');
    }
  };

  return (
    <Page title="Ciklusok és célok" actions={<InfoLink slug="mezociklus" label="Mezociklus és periodizáció" />}>
      <Panel aria-labelledby="c-run">
        <PanelHeader><PanelTitle id="c-run">Mezociklus</PanelTitle></PanelHeader>
        <PanelBody className="flex flex-col gap-3">
          {running && progress ? (
            <>
              <p className="type-display text-4xl">{progress.currentWeek}. hét / {running.length_weeks}</p>
              <p className="text-sm text-muted">{STATUS[running.status]} · indult {d(running.started_on)} · {planCycleWeeks(methodConfigSchema.safeParse(running.profile_snapshot).data ?? method.config)[progress.currentWeek - 1]?.phase === 'deload' ? 'deload hét' : 'terhelő hét'} · cél RIR {data.currentWeekRow?.target_rir ?? '–'}</p>
              <p className="text-sm">Lezárt napok: {progress.resolvedPct} % · teljesítve: {progress.completionPct} %</p>
              <p className="text-xs text-muted">A hét akkor lép, ha minden tervezett napja teljesítve vagy kihagyva. A spontán edzés nem számít bele; szüneteltetés alatt nem lép.</p>
              <div className="flex flex-wrap gap-2">
                {running.status === 'active'
                  ? <Button variant="secondary" onClick={() => void setCycleStatus(store, running, 'paused', progress.currentWeek, today)}>Szüneteltetés</Button>
                  : <Button variant="secondary" onClick={() => void setCycleStatus(store, running, 'active', progress.currentWeek, today)}>Folytatás</Button>}
                <Button variant="secondary" onClick={() => void setCycleStatus(store, running, 'completed', progress.currentWeek, today)}>Lezárás és értékelés</Button>
                <Button variant="ghost" onClick={() => void setCycleStatus(store, running, 'cancelled', progress.currentWeek, today)}>Megszakítás</Button>
              </div>
            </>
          ) : (
            <>
              <p className="text-[15px] text-muted">
                {active ? `Új ciklus az aktív tervhez: „${active.program.name}”, ${method.config.cycleLengthWeeks} hét, profil: ${method.name}.` : 'Nincs aktív edzésterv.'}
              </p>
              <label className="flex max-w-sm flex-col gap-1 text-sm font-semibold">Makrociklus (opcionális)
                <Select value={macroId} onChange={(e) => setMacroId(e.target.value)}><option value="">Nincs</option>{macros.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</Select>
              </label>
              <Button className="self-start" disabled={!active} onClick={() => void start()}>Mezociklus indítása</Button>
            </>
          )}
          {error ? <FieldMessage tone="danger" role="alert">{error}</FieldMessage> : null}
        </PanelBody>
      </Panel>

      <Evaluation cycle={cycles.find((c) => c.status === 'completed') ?? null} />

      <Panel aria-labelledby="c-hist">
        <PanelHeader><PanelTitle id="c-hist">Korábbi ciklusok</PanelTitle></PanelHeader>
        <PanelBody>
          {cycles.length === 0 ? <p className="text-[15px] text-muted">Még nem volt mezociklus.</p> : (
            <ul className="divide-y divide-line">{cycles.map((c) => (
              <li key={c.id} className="py-2 text-sm"><span className="font-semibold">{d(c.started_on)} – {d(c.ended_on)}</span> · {c.length_weeks} hét · {STATUS[c.status]}{c.macrocycle_id ? ` · ${macros.find((m) => m.id === c.macrocycle_id)?.label ?? ''}` : ''}</li>
            ))}</ul>
          )}
        </PanelBody>
      </Panel>

      <Macrocycles macros={macros} />
    </Page>
  );
}

function Evaluation({ cycle }: { cycle: MesocyclesRow | null }) {
  const catalog = useCatalog();
  const sessions = useTable('sessions');
  const sesEx = useTable('session_exercises');
  const sets = useTable('session_sets');
  const versions = useTable('program_versions');
  const evaluation = useMemo(() => {
    if (!cycle || !catalog || !sessions || !sesEx || !sets || !versions) return null;
    const inRange = sessions.filter((s) => s.local_date >= (cycle.started_on ?? '') && s.local_date <= (cycle.ended_on ?? '9999'));
    const logged = toLoggedSets(inRange, sesEx, sets);
    const method = methodConfigSchema.safeParse(cycle.profile_snapshot);
    const version = versions.find((v) => v.id === cycle.program_version_id);
    const planned = new Map((version ? configOf(version).days.flatMap((dd) => dd.exercises) : []).map((e) => [e.exerciseRef, { prescribedSets: e.workSets, repMax: e.repMax, targetRir: e.targetRir }]));
    if (!method.success) return null;
    return evaluateCycle({ setsByExercise: logged, catalog: catalog.entries, method: method.data, resolvedPct: 0, completionPct: 0, planned, achievableFor: (ref) => { const e = catalog.entries.find((x) => x.id === ref); return e ? achievableForExercise(catalog.equipment, e) : []; } });
  }, [cycle, catalog, sessions, sesEx, sets, versions]);
  if (!cycle) return null;
  return (
    <Panel aria-labelledby="c-eval">
      <PanelHeader><PanelTitle id="c-eval">Utolsó lezárt ciklus értékelése</PanelTitle></PanelHeader>
      <PanelBody className="flex flex-col gap-2">
        {!evaluation || evaluation.insufficientData ? (
          <EmptyState title="Nincs elég adat">Az értékeléshez rögzített edzések kellenek ebből az időszakból. Az edzésnapló a 6. fázisban érkezik.</EmptyState>
        ) : (
          <>
            {evaluation.notesHu.map((n) => <p key={n} className="text-sm text-warning">{n}</p>)}
            <ul className="divide-y divide-line text-sm">{evaluation.exercises.map((e) => (
              <li key={e.exerciseRef} className="py-2"><span className="font-semibold">{e.name}</span> · {e.sessions} edzés · {e.reasonHu}{e.nextStartKg !== null ? ` Javasolt kezdősúly: ${formatKg(e.nextStartKg)}.` : ''}</li>
            ))}</ul>
            <p className="text-xs text-muted">A javaslatok nem lépnek életbe maguktól; új ciklust te indítasz.</p>
          </>
        )}
      </PanelBody>
    </Panel>
  );
}

function Macrocycles({ macros }: { macros: MacrocyclesRow[] }) {
  const { store } = useData();
  const [draft, setDraft] = useState<{ id?: string; label: string; goal: string; start_date: string; end_date: string; milestones: Milestone[] } | null>(null);
  const edit = (m?: MacrocyclesRow) => setDraft(m ? { id: m.id, label: m.label, goal: m.goal ?? '', start_date: m.start_date ?? '', end_date: m.end_date ?? '', milestones: (m.milestones as unknown as Milestone[] | null) ?? [] } : { label: '', goal: '', start_date: '', end_date: '', milestones: [] });
  const [err, setErr] = useState<string | null>(null);
  const save = async () => {
    if (!draft || !draft.label.trim()) return setErr('Adj nevet a makrociklusnak.');
    if (draft.start_date && draft.end_date && draft.start_date > draft.end_date) return setErr('A kezdés nem lehet a befejezés után.');
    await saveMacrocycle(store, { ...(draft.id ? { id: draft.id } : {}), label: draft.label.trim(), goal: draft.goal.trim() || null, start_date: draft.start_date || null, end_date: draft.end_date || null, milestones: draft.milestones.filter((m) => m.label.trim()) });
    setDraft(null);
    setErr(null);
  };
  return (
    <Panel aria-labelledby="c-macro">
      <PanelHeader><PanelTitle id="c-macro">Hosszú távú célok (makrociklus)</PanelTitle></PanelHeader>
      <PanelBody className="flex flex-col gap-3">
        {macros.length === 0 && !draft ? <p className="text-[15px] text-muted">Még nincs hosszú távú cél.</p> : null}
        <ul className="flex flex-col gap-2">{macros.map((m) => (
          <li key={m.id} className="rounded-[var(--radius-control)] border border-line p-3 text-sm">
            <button type="button" className="text-left" onClick={() => edit(m)}><span className="font-semibold">{m.label}</span> · {d(m.start_date)} – {d(m.end_date)}</button>
            {m.goal ? <p className="text-muted">{m.goal}</p> : null}
            {((m.milestones as unknown as Milestone[] | null) ?? []).map((ms, i) => <p key={i}>{ms.done ? '✓' : '○'} {ms.label}{ms.date ? ` (${d(ms.date)})` : ''}</p>)}
          </li>
        ))}</ul>
        {draft ? (
          <div className="flex flex-col gap-2 rounded-[var(--radius-control)] border border-line-strong p-3">
            <label className="flex flex-col gap-1 text-sm font-semibold">Név<Input value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} /></label>
            <label className="flex flex-col gap-1 text-sm font-semibold">Cél<Textarea value={draft.goal} onChange={(e) => setDraft({ ...draft, goal: e.target.value })} /></label>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-sm font-semibold">Kezdés<input type="date" className="h-11 rounded-[var(--radius-control)] border border-line-strong bg-bg px-3 text-base" value={draft.start_date} onChange={(e) => setDraft({ ...draft, start_date: e.target.value })} /></label>
              <label className="flex flex-col gap-1 text-sm font-semibold">Befejezés<input type="date" className="h-11 rounded-[var(--radius-control)] border border-line-strong bg-bg px-3 text-base" value={draft.end_date} onChange={(e) => setDraft({ ...draft, end_date: e.target.value })} /></label>
            </div>
            <span className="text-sm font-semibold">Mérföldkövek</span>
            {draft.milestones.map((m, i) => (
              <div key={i} className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
                <input type="checkbox" aria-label="Teljesítve" className="size-5" checked={m.done} onChange={(e) => setDraft({ ...draft, milestones: draft.milestones.map((x, k) => (k === i ? { ...x, done: e.target.checked } : x)) })} />
                <Input aria-label="Mérföldkő" value={m.label} onChange={(e) => setDraft({ ...draft, milestones: draft.milestones.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)) })} />
                <input type="date" aria-label="Dátum" className="h-11 rounded-[var(--radius-control)] border border-line-strong bg-bg px-2 text-base" value={m.date ?? ''} onChange={(e) => setDraft({ ...draft, milestones: draft.milestones.map((x, k) => (k === i ? { ...x, date: e.target.value || null } : x)) })} />
              </div>
            ))}
            <Button variant="ghost" className="self-start" onClick={() => setDraft({ ...draft, milestones: [...draft.milestones, { label: '', date: null, done: false }] })}>Mérföldkő hozzáadása</Button>
            {err ? <FieldMessage tone="danger" role="alert">{err}</FieldMessage> : null}
            <div className="flex gap-2"><Button onClick={() => void save()}>Mentés</Button><Button variant="ghost" onClick={() => setDraft(null)}>Mégse</Button></div>
          </div>
        ) : <Button variant="secondary" className="self-start" onClick={() => edit()}>Új makrociklus</Button>}
      </PanelBody>
    </Panel>
  );
}
