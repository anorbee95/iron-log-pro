import { recordError } from '@/lib/diagnostics';
import { ArrowDown, ArrowUp, Copy, Link2, Link2Off, Plus, Trash2, Undo2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useData } from '@/app/data/DataProvider';
import { usePlans } from '@/app/data/usePlans';
import { useCatalog, useTable } from '@/app/data/useTable';
import { RIR_VALUES } from '@/data/schema/model';
import type { ProgramVersionsRow } from '@/data/schema/types.gen';
import { rankSubstitutions, type CatalogEntry } from '@/domain/exercise/catalog';
import { LOAD_MODES, MUSCLES, type Pattern } from '@/domain/exercise/taxonomy';
import { applyShortening, checkPlan, proposeShortening, type ShorteningProposal } from '@/domain/program/check';
import * as E from '@/domain/program/edit';
import { estimateDaySeconds, weeklyDirectSets, weeklyIndirectSets } from '@/domain/program/estimate';
import { activateProgram, configOf, saveVersion, undoLastSave } from '@/domain/program/repository';
import { WEEKDAYS_HU, type PlanConfig, type PlanDay, type PlanExercise, type Rir } from '@/domain/program/types';
import { ExercisePicker } from '@/features/exercises/ExercisePicker';
import { cn } from '@/lib/cn';
import { formatDate, formatDuration, formatNumber } from '@/lib/format';
import { Button } from '@/ui/components/button';
import { EmptyState } from '@/ui/components/empty-state';
import { FieldMessage, Input, Select, Textarea } from '@/ui/components/field';
import { NumberField } from '@/ui/components/number-field';
import { Page } from '@/ui/components/page';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/ui/components/panel';
import { Segmented } from '@/ui/components/segmented';

const uuid = () => crypto.randomUUID();
const DRAFT_KEY = (id: string) => `plan-editor:${id}`;

export function PlanEditorPage() {
  const { programId = '' } = useParams();
  const plans = usePlans();
  const catalog = useCatalog();
  const profiles = useTable('profiles');
  const priorities = useTable('muscle_priorities');
  const { store } = useData();
  const view = plans?.views.find((v) => v.program.id === programId);
  const [draft, setDraft] = useState<{ name: string; config: PlanConfig } | null>(null);
  const [restored, setRestored] = useState(false);
  const [saving, setSaving] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [picking, setPicking] = useState<string | null>(null);
  const [proposal, setProposal] = useState<ShorteningProposal | null>(null);
  const [viewVersion, setViewVersion] = useState<ProgramVersionsRow | null>(null);
  const loaded = useRef(false);

  // Initial load: a locally autosaved, unsaved editor draft wins over the stored version.
  useEffect(() => {
    if (loaded.current || !view?.config) return;
    loaded.current = true;
    void store.db.get('active_draft', DRAFT_KEY(programId)).then((d) => {
      const saved = { name: view.program.name, config: view.config as PlanConfig };
      const local = d?.data as { name: string; config: PlanConfig; baseVersion: string } | undefined;
      if (local && local.baseVersion === view.version?.id && JSON.stringify({ name: local.name, config: local.config }) !== JSON.stringify(saved)) {
        setDraft({ name: local.name, config: local.config });
        setRestored(true);
      } else setDraft(saved);
    });
  }, [view, programId, store]);

  const dirty = Boolean(draft && view && (draft.name !== view.program.name || JSON.stringify(draft.config) !== JSON.stringify(view.config)));
  useEffect(() => {
    if (!draft || !view?.version) return;
    const t = setTimeout(() => {
      // Best effort: the database may already be closing when the page unmounts.
      if (dirty) store.db.put('active_draft', { id: DRAFT_KEY(programId), kind: 'plan-editor', data: { ...draft, baseVersion: view.version?.id }, updated_at: new Date().toISOString() }).catch(() => undefined);
      else store.db.delete('active_draft', DRAFT_KEY(programId)).catch(() => undefined);
    }, 400);
    return () => clearTimeout(t);
  }, [draft, dirty, programId, store, view]);

  const lookup = useMemo(() => {
    const m = new Map(catalog?.entries.map((e) => [e.id, e]));
    return (ref: string) => m.get(ref);
  }, [catalog]);
  const profile = profiles?.[0] ?? null;
  const issues = useMemo(() => (draft && catalog ? E.validatePlan(draft.config, draft.name) : []), [draft, catalog]);
  const checks = useMemo(() => (draft && catalog && priorities ? checkPlan(draft.config, { catalog: catalog.entries, caps: catalog.caps, priorities, preferredMinutes: profile?.preferred_minutes ?? null, avoidPatterns: (profile?.avoid_patterns ?? []) as Pattern[] }) : []), [draft, catalog, priorities, profile]);

  if (!plans || !catalog) return null;
  if (!view) return <Page title="Edzésterv"><EmptyState title="A terv nem található" action={<Button asChild variant="secondary"><Link to="/edzesterv">Vissza</Link></Button>} /></Page>;
  if (!draft) return null;

  const cfg = draft.config;
  const edit = (fn: (c: PlanConfig) => PlanConfig) => { setDraft({ ...draft, config: fn(cfg) }); setCanUndo(false); setMessage(null); };

  const save = async (config: PlanConfig = cfg, note: string | null = null) => {
    if (E.validatePlan(config, draft.name).length) return;
    setSaving(true);
    try {
      const program = { ...view.program, name: draft.name.trim(), scheduling_mode: config.schedulingMode };
      const r = await saveVersion(store, program, config, lookup, uuid, note);
      await store.db.delete('active_draft', DRAFT_KEY(programId)).catch(() => undefined);
      setDraft({ name: r.program.name, config: r.config });
      setCanUndo(true);
      setRestored(false);
      setProposal(null);
      setMessage(`Mentve: ${r.version.version}. verzió.`);
    } catch (e) {
      recordError('plan_save_failed', e);
      setMessage('A mentés nem sikerült; a módosítás az eszközön megmaradt.');
    } finally {
      setSaving(false);
    }
  };

  const undo = async () => {
    setSaving(true);
    const r = await undoLastSave(store, view.program, lookup, uuid);
    if (r) { setDraft({ name: r.program.name, config: r.config }); setMessage(`Visszavonva: ${r.version.version}. verzió az előző állapottal.`); }
    setCanUndo(false);
    setSaving(false);
  };

  const versions = plans.versions.filter((v) => v.program_id === programId).sort((a, b) => b.version - a.version);
  const direct = weeklyDirectSets(cfg, lookup);
  const indirect = weeklyIndirectSets(cfg, lookup);

  return (
    <Page title={draft.name || 'Névtelen terv'}>
      <Panel aria-label="Terv beállításai">
        <PanelBody className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-sm font-semibold">Terv neve<Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></label>
          <div className="flex flex-col gap-1">
            <span className="text-sm font-semibold">Ütemezés</span>
            <Segmented label="Ütemezés" value={cfg.schedulingMode} onChange={(m) => edit((c) => ({ ...c, schedulingMode: m }))}
              options={[{ value: 'sequence', label: 'Sorrend szerint' }, { value: 'weekdays', label: 'Fix napokon' }]} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button disabled={!dirty || issues.length > 0 || saving} onClick={() => void save()}>Mentés új verzióként</Button>
            {canUndo ? <Button variant="ghost" disabled={saving} onClick={() => void undo()}><Undo2 /> Visszavonás</Button> : null}
            {view.program.status !== 'active' ? <Button variant="secondary" disabled={dirty} onClick={() => void activateProgram(store, view.program.id)}>Aktiválás</Button> : <span className="text-sm text-muted">Aktív terv</span>}
            {dirty ? <span className="text-sm text-warning">Mentetlen módosítás (az eszközön megőrizve)</span> : null}
          </div>
          {restored ? <FieldMessage>Az előző, el nem mentett szerkesztést visszaállítottam.</FieldMessage> : null}
          {message ? <FieldMessage role="status" tone="success">{message}</FieldMessage> : null}
          {issues.length ? <ul role="alert" className="list-disc pl-5 text-sm text-danger">{issues.slice(0, 8).map((i, k) => <li key={k}>{i.message}</li>)}</ul> : null}
        </PanelBody>
      </Panel>

      {cfg.days.map((d, di) => (
        <DayCard key={d.id} day={d} index={di} config={cfg} lookup={lookup} edit={edit} picking={picking === d.id} setPicking={(v) => setPicking(v ? d.id : null)}
          picker={<ExercisePicker entries={catalog.entries} caps={catalog.caps} onSelect={(e) => { edit((c) => E.addExercise(c, d.id, E.newExercise(uuid, e.id))); setPicking(null); }} />} />
      ))}
      <Button variant="secondary" className="self-start" onClick={() => edit((c) => E.addDay(c, E.newDay(uuid, `${c.days.length + 1}. nap`)))}><Plus /> Nap hozzáadása</Button>

      <Panel aria-labelledby="plan-check">
        <PanelHeader><PanelTitle id="plan-check">Tervellenőrzés</PanelTitle></PanelHeader>
        <PanelBody className="flex flex-col gap-3">
          {checks.length === 0 ? <p className="text-[15px] text-muted">Nem találtam eltérést a felszereléshez, időkerethez és célokhoz képest.</p> : (
            <ul className="flex flex-col gap-2">
              {checks.map((c, k) => {
                const day = cfg.days.find((x) => x.id === c.dayId);
                const ex = day?.exercises.find((x) => x.id === c.exerciseId);
                const base = ex ? lookup(ex.exerciseRef) : undefined;
                const subs = base && (c.code === 'incompatible' || c.code === 'excluded' || c.code === 'avoided_pattern') ? rankSubstitutions(base, catalog.entries, catalog.caps, 3) : [];
                const limit = day ? (day.timeLimitMinutes ?? profile?.preferred_minutes ?? null) : null;
                return (
                  <li key={k} className={cn('rounded-[var(--radius-control)] border p-3 text-sm', c.severity === 'warning' ? 'border-warning/60' : 'border-line')}>
                    <p>{c.message}</p>
                    {subs.length ? (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {subs.map((s) => <Button key={s.entry.id} variant="secondary" onClick={() => day && ex && edit((cc) => E.updateExercise(cc, day.id, ex.id, { exerciseRef: s.entry.id }))}>Csere: {s.entry.nameHu}</Button>)}
                      </div>
                    ) : null}
                    {c.code === 'over_time' && day && limit !== null ? <Button variant="ghost" className="mt-1" onClick={() => setProposal(proposeShortening(cfg, day.id, limit))}>Rövidítési javaslat</Button> : null}
                  </li>
                );
              })}
            </ul>
          )}
          {proposal ? (
            <div role="dialog" aria-label="Rövidítési javaslat" className="flex flex-col gap-2 rounded-[var(--radius-control)] border border-accent-ink p-3 text-sm">
              <p>Becsült idő {proposal.beforeMinutes} → {proposal.afterMinutes} perc. Javasolt változás:</p>
              <ul className="list-disc pl-5">{proposal.changes.map((ch) => { const e = cfg.days.flatMap((x) => x.exercises).find((x) => x.id === ch.exerciseId); return <li key={ch.exerciseId}>{lookup(e?.exerciseRef ?? '')?.nameHu}: {ch.from} → {ch.to} munkasorozat</li>; })}</ul>
              <div className="flex gap-2">
                <Button disabled={saving || dirty} onClick={() => void save(applyShortening(cfg, proposal), 'Rövidítés jóváhagyva')}>Jóváhagyom és mentem</Button>
                <Button variant="ghost" onClick={() => setProposal(null)}>Elvetem</Button>
              </div>
              {dirty ? <FieldMessage>Előbb mentsd el a többi módosítást.</FieldMessage> : null}
            </div>
          ) : null}
          <details>
            <summary className="cursor-pointer text-sm font-semibold">Heti sorozatszám izmonként</summary>
            <p className="mt-1 text-xs text-muted">Közvetlen = a gyakorlat fő izma. A közvetett becslés (másodlagos izom × 0,5) külön szerepel, és nem adódik hozzá.</p>
            <table className="mt-2 w-full text-sm"><thead><tr className="text-left text-muted"><th className="font-medium">Izom</th><th className="font-medium">Közvetlen</th><th className="font-medium">Közvetett (becslés)</th></tr></thead>
              <tbody>{(Object.keys(MUSCLES) as (keyof typeof MUSCLES)[]).filter((m) => direct.get(m) || indirect.get(m)).map((m) => <tr key={m} className="border-t border-line"><td className="py-1">{MUSCLES[m]}</td><td>{direct.get(m) ?? 0}</td><td>{formatNumber(indirect.get(m) ?? 0, 1)}</td></tr>)}</tbody>
            </table>
          </details>
          <p className="text-xs text-muted">Az időbecslés és a küszöbök mérnöki feltételezések; a valós naplók alapján pontosodnak.</p>
        </PanelBody>
      </Panel>

      <Panel aria-labelledby="versions">
        <PanelHeader><PanelTitle id="versions">Verziók</PanelTitle></PanelHeader>
        <PanelBody>
          <ol className="flex flex-col divide-y divide-line">
            {versions.map((v) => (
              <li key={v.id}>
                <button type="button" className="flex min-h-11 w-full items-center gap-3 py-2 text-left" onClick={() => setViewVersion(viewVersion?.id === v.id ? null : v)} aria-expanded={viewVersion?.id === v.id}>
                  <span className="type-display w-10 text-2xl">{v.version}.</span>
                  <span className="flex-1 text-sm"><span className="block">{v.note ?? 'Módosítás'}</span><span className="text-muted">{formatDate(new Date(v.created_at))}{v.id === view.program.current_version_id ? ' · aktuális' : ''}</span></span>
                </button>
                {viewVersion?.id === v.id ? (
                  <div className="pb-3 text-sm text-muted">{configOf(v).days.map((d) => <p key={d.id}><span className="text-text">{d.label}:</span> {d.exercises.map((e) => `${lookup(e.exerciseRef)?.nameHu ?? e.exerciseRef} ${e.workSets}×${e.repMin}–${e.repMax}`).join(', ') || '–'}</p>)}</div>
                ) : null}
              </li>
            ))}
          </ol>
          <p className="mt-2 text-xs text-muted">A verziók nem módosíthatók; a már rögzített edzések mindig a saját verziójukat mutatják.</p>
        </PanelBody>
      </Panel>
    </Page>
  );
}

interface DayCardProps {
  day: PlanDay;
  index: number;
  config: PlanConfig;
  lookup: (ref: string) => CatalogEntry | undefined;
  edit: (fn: (c: PlanConfig) => PlanConfig) => void;
  picking: boolean;
  setPicking: (v: boolean) => void;
  picker: React.ReactNode;
}

function DayCard({ day, config, lookup, edit, picking, setPicking, picker }: DayCardProps) {
  const minutes = Math.round(estimateDaySeconds(day) / 60);
  const bs = E.blocks(day.exercises);
  return (
    <Panel aria-label={day.label}>
      <PanelBody className="flex flex-col gap-3">
        <div className="grid grid-cols-[1fr_auto] items-end gap-2 sm:grid-cols-[1fr_auto_auto_auto]">
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Nap neve<Input value={day.label} onChange={(e) => edit((c) => E.updateDay(c, day.id, { label: e.target.value }))} /></label>
          <div className="flex gap-1">
            <Button variant="ghost" size="icon" aria-label={`${day.label} másolása`} onClick={() => edit((c) => E.duplicateDay(c, day.id, uuid))}><Copy /></Button>
            <Button variant="ghost" size="icon" aria-label={`${day.label} törlése`} disabled={config.days.length === 1} onClick={() => edit((c) => E.removeDay(c, day.id))}><Trash2 /></Button>
          </div>
          {config.schedulingMode === 'weekdays' ? (
            <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Nap a héten
              <Select value={day.weekday ?? ''} onChange={(e) => edit((c) => E.updateDay(c, day.id, { weekday: e.target.value ? Number(e.target.value) : null }))}>
                <option value="">Válassz</option>{WEEKDAYS_HU.map((w, i) => <option key={w} value={i + 1}>{w}</option>)}
              </Select>
            </label>
          ) : null}
          <NumberField label="Időkeret (perc)" integer allowEmpty value={day.timeLimitMinutes} onChange={(v) => edit((c) => E.updateDay(c, day.id, { timeLimitMinutes: v }))} />
        </div>
        <p className="text-sm text-muted">Becsült időtartam: kb. {minutes} perc{day.timeLimitMinutes && minutes > day.timeLimitMinutes ? <span className="text-warning"> – túllépi az időkeretet</span> : null}</p>
        {bs.length === 0 ? <p className="text-[15px] text-muted">Még nincs gyakorlat ezen a napon.</p> : (
          <ol className="flex flex-col gap-2">
            {bs.map((block, bi) => (
              <li key={block[0]?.id} className={cn('flex flex-col gap-2', block.length === 2 && 'rounded-[var(--radius-panel)] border border-accent-ink/60 p-2')}>
                {block.length === 2 ? <span className="text-xs font-semibold text-accent-ink">Szuperszett – a pihenő a pár után következik</span> : null}
                {block.map((e) => <ExerciseEditor key={e.id} day={day} ex={e} lookup={lookup} edit={edit} first={bi === 0} last={bi === bs.length - 1} />)}
              </li>
            ))}
          </ol>
        )}
        {picking ? (
          <div className="flex flex-col gap-2 rounded-[var(--radius-panel)] border border-line-strong p-2">
            <div className="flex items-center justify-between"><span className="font-semibold">Gyakorlat kiválasztása</span><Button variant="ghost" onClick={() => setPicking(false)}>Bezárás</Button></div>
            {picker}
          </div>
        ) : <Button variant="secondary" className="self-start" onClick={() => setPicking(true)}><Plus /> Gyakorlat hozzáadása</Button>}
      </PanelBody>
    </Panel>
  );
}

function ExerciseEditor({ day, ex, lookup, edit, first, last }: { day: PlanDay; ex: PlanExercise; lookup: DayCardProps['lookup']; edit: DayCardProps['edit']; first: boolean; last: boolean }) {
  const info = lookup(ex.exerciseRef);
  const set = (patch: Partial<PlanExercise>) => edit((c) => E.updateExercise(c, day.id, ex.id, patch));
  const idx = day.exercises.findIndex((x) => x.id === ex.id);
  const next = day.exercises[idx + 1];
  const canPair = !ex.supersetGroup && next && !next.supersetGroup;
  const weightLabel = info?.loadMode === 'bodyweight_assisted' ? 'Rásegítés (kg)' : info?.loadMode === 'bodyweight_added' ? 'Hozzáadott súly (kg)' : info?.implement === 'dumbbell' || info?.implement === 'kettlebell' ? 'Súly darabonként (kg)' : info?.loadMode === 'bodyweight' ? 'Hozzáadott súly (kg)' : 'Összsúly (kg)';
  return (
    <div className="rounded-[var(--radius-control)] border border-line bg-bg p-2">
      <p className="px-1 pt-1 font-semibold leading-snug">{info?.nameHu ?? 'Ismeretlen gyakorlat'}</p>
      <p className="px-1 text-sm text-muted">
        {ex.warmupSets ? `${ex.warmupSets} bemelegítő + ` : ''}{ex.workSets} × {ex.repMin}–{ex.repMax}{ex.targetRir ? ` · RIR ${ex.targetRir}` : ''} · pihenő {formatDuration(ex.restSeconds)}{ex.plannedWeightKg !== null ? ` · ${formatNumber(ex.plannedWeightKg)} kg` : ''}
      </p>
      <div className="flex flex-wrap items-center gap-1">
        <Button variant="ghost" size="icon" aria-label="Feljebb" disabled={first} onClick={() => edit((c) => E.moveExercise(c, day.id, ex.id, -1))}><ArrowUp /></Button>
        <Button variant="ghost" size="icon" aria-label="Lejjebb" disabled={last} onClick={() => edit((c) => E.moveExercise(c, day.id, ex.id, 1))}><ArrowDown /></Button>
        {ex.supersetGroup ? <Button variant="ghost" size="icon" aria-label="Szuperszett bontása" onClick={() => edit((c) => E.toggleSupersetWithNext(c, day.id, ex.id, uuid))}><Link2Off /></Button>
          : canPair ? <Button variant="ghost" size="icon" aria-label="Szuperszett a következővel" onClick={() => edit((c) => E.toggleSupersetWithNext(c, day.id, ex.id, uuid))}><Link2 /></Button> : null}
        <Button variant="ghost" size="icon" aria-label="Gyakorlat másolása" onClick={() => edit((c) => E.duplicateExercise(c, day.id, ex.id, uuid))}><Copy /></Button>
        <Button variant="ghost" size="icon" aria-label="Gyakorlat törlése" onClick={() => edit((c) => E.removeExercise(c, day.id, ex.id))}><Trash2 /></Button>
      </div>
      <details className="group">
        <summary className="flex min-h-11 cursor-pointer items-center px-1 text-sm font-semibold text-accent-ink">Paraméterek szerkesztése</summary>
      {info ? <p className="mb-2 text-xs text-muted">{LOAD_MODES[info.loadMode]}{info.unilateral ? ' · egyoldalas: az ismétlésszám közös, oldalanként nem kell külön rögzíteni' : ''}</p> : null}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        <NumberField label="Munkasorozat" integer value={ex.workSets} onChange={(v) => v !== null && set({ workSets: v, setOverrides: ex.setOverrides.filter((o) => o.setIndex < v) })} />
        <NumberField label="Bemelegítő" integer value={ex.warmupSets} onChange={(v) => v !== null && set({ warmupSets: v })} />
        <NumberField label="Ism. min" integer value={ex.repMin} onChange={(v) => v !== null && set({ repMin: v })} />
        <NumberField label="Ism. max" integer value={ex.repMax} onChange={(v) => v !== null && set({ repMax: v })} />
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">RIR-cél
          <Select value={ex.targetRir ?? ''} onChange={(e) => set({ targetRir: (e.target.value || null) as Rir | null })}><option value="">nincs</option>{RIR_VALUES.map((r) => <option key={r} value={r}>{r}</option>)}</Select>
        </label>
        <NumberField label={`Pihenő (mp) ${formatDuration(ex.restSeconds)}`} integer value={ex.restSeconds} onChange={(v) => v !== null && set({ restSeconds: v })} />
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <NumberField label={weightLabel} allowEmpty value={ex.plannedWeightKg} onChange={(v) => set({ plannedWeightKg: v })} />
      </div>
      <details className="mt-2">
        <summary className="cursor-pointer text-sm font-semibold">Sorozatonkénti célok és jegyzet</summary>
        <div className="mt-2 flex flex-col gap-2">
          {Array.from({ length: ex.workSets }, (_, i) => {
            const o = ex.setOverrides.find((x) => x.setIndex === i);
            const t = E.effectiveSetTarget(ex, i);
            const put = (patch: { repMin?: number | undefined; repMax?: number | undefined; targetRir?: Rir | undefined }) => {
              const merged: Record<string, unknown> = { ...(o ?? {}), ...patch };
              // Values equal to the exercise default are not overrides.
              const base: Record<string, unknown> = { repMin: ex.repMin, repMax: ex.repMax, targetRir: ex.targetRir ?? undefined };
              const clean = Object.fromEntries(Object.entries(merged).filter(([k, val]) => k !== 'setIndex' && val !== undefined && val !== null && val !== base[k]));
              const next = Object.keys(clean).length ? [{ setIndex: i, ...clean }] : [];
              set({ setOverrides: [...ex.setOverrides.filter((x) => x.setIndex !== i), ...(next as typeof ex.setOverrides)].sort((a, b) => a.setIndex - b.setIndex) });
            };
            return (
              <div key={i} className="grid grid-cols-[auto_1fr_1fr_1fr] items-end gap-2">
                <span className="pb-3 text-sm font-semibold">{i + 1}.</span>
                <NumberField label="Ism. min" integer value={t.repMin} onChange={(v) => put({ repMin: v ?? undefined })} />
                <NumberField label="Ism. max" integer value={t.repMax} onChange={(v) => put({ repMax: v ?? undefined })} />
                <label className="flex flex-col gap-1 text-xs font-semibold text-muted">RIR
                  <Select value={t.targetRir ?? ''} onChange={(e) => put({ targetRir: (e.target.value || undefined) as Rir | undefined })}><option value="">–</option>{RIR_VALUES.map((r) => <option key={r} value={r}>{r}</option>)}</Select>
                </label>
              </div>
            );
          })}
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Jegyzet<Textarea value={ex.notes} onChange={(e) => set({ notes: e.target.value })} /></label>
        </div>
      </details>
      </details>
    </div>
  );
}
