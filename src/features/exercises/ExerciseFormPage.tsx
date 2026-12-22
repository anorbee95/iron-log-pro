import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { useData } from '@/app/data/DataProvider';
import { useCatalog } from '@/app/data/useTable';
import { validateExercise, type ExerciseDraft } from '@/domain/exercise/validate';
import { DIFFICULTY, LOAD_MODES, MUSCLES, PATTERNS, REQUIREMENTS, type CatalogExercise, type Muscle, type Requirement } from '@/domain/exercise/taxonomy';
import { cn } from '@/lib/cn';
import { Button } from '@/ui/components/button';
import { FieldLabel, FieldMessage, Input, Select, Textarea, Toggle } from '@/ui/components/field';
import { Page } from '@/ui/components/page';
import { Panel, PanelBody } from '@/ui/components/panel';

type Draft = ExerciseDraft;

const EMPTY: Draft = { name_hu: '', primary_muscle: 'chest', secondary_muscles: [], pattern: 'horizontal_push', equipment_requirements: [], difficulty: 2, load_mode: 'external', unilateral: false, instructions: '', common_errors: '', video_url: null, variant_group: null, based_on_ref: null, image_ref: null };

const fromCatalog = (e: CatalogExercise): Draft => ({
  name_hu: `${e.nameHu} (saját)`, primary_muscle: e.primaryMuscle, secondary_muscles: [...e.secondaryMuscles], pattern: e.pattern,
  equipment_requirements: [...e.requires], difficulty: e.difficulty, load_mode: e.loadMode, unilateral: e.unilateral,
  instructions: e.instructions, common_errors: e.commonErrors, video_url: e.videoUrl, variant_group: e.variantGroup, based_on_ref: e.id, image_ref: null,
});


function Chips<T extends string>({ label, options, values, onToggle }: { label: string; options: Record<T, string>; values: T[]; onToggle: (v: T) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-semibold">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {(Object.entries(options) as [T, string][]).map(([k, v]) => (
          <button key={k} type="button" aria-pressed={values.includes(k)} onClick={() => onToggle(k)}
            className={cn('min-h-11 rounded-[var(--radius-control)] border px-3 text-sm', values.includes(k) ? 'border-accent-ink bg-raised text-text' : 'border-line text-muted')}>{v}</button>
        ))}
      </div>
    </fieldset>
  );
}

export function ExerciseFormPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { store } = useData();
  const catalog = useCatalog();
  const editing = catalog?.custom.find((c) => c.id === id) ?? null;
  const base = catalog?.entries.find((e) => e.id === params.get('alap'));
  const initial = useMemo<Draft | null>(() => {
    if (!catalog) return null;
    if (id) return editing ? { ...EMPTY, ...editing } : null;
    return base ? fromCatalog(base) : EMPTY;
  }, [catalog, id, editing, base]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof Draft, string>>>({});
  const d = draft ?? initial;
  if (!catalog || !d) return null;

  const set = (patch: Partial<Draft>) => setDraft({ ...d, ...patch });
  const toggleIn = <T extends string>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const names = catalog.entries.filter((x) => x.id !== id).map((x) => x.nameHu);
    const errs = validateExercise(d, names);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const saved = await store.put('exercises', {
      ...d, name_hu: d.name_hu.trim(), instructions: d.instructions?.trim() || null, common_errors: d.common_errors?.trim() || null,
      video_url: d.video_url?.trim() || null, variant_group: d.variant_group?.trim() || null, ...(editing ? { id: editing.id } : {}),
    });
    navigate(`/tovabbiak/gyakorlatok/${saved.id}`, { replace: true });
  };


  return (
    <Page title={editing ? 'Saját gyakorlat szerkesztése' : 'Új saját gyakorlat'}>
      <Panel>
        <PanelBody>
          <form onSubmit={(e) => void submit(e)} noValidate className="flex flex-col gap-5">
            <div className="flex flex-col gap-1">
              <FieldLabel htmlFor="ex-name">Név</FieldLabel>
              <Input id="ex-name" value={d.name_hu} onChange={(e) => set({ name_hu: e.target.value })} aria-invalid={Boolean(errors.name_hu)} />
              {errors.name_hu ? <FieldMessage tone="danger" role="alert">{errors.name_hu}</FieldMessage> : null}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-sm font-semibold">Fő izom
                <Select value={d.primary_muscle} onChange={(e) => set({ primary_muscle: e.target.value })}>{Object.entries(MUSCLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
              </label>
              <label className="flex flex-col gap-1 text-sm font-semibold">Mozgásminta
                <Select value={d.pattern ?? ''} onChange={(e) => set({ pattern: e.target.value })}>{Object.entries(PATTERNS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
              </label>
              <label className="flex flex-col gap-1 text-sm font-semibold">Terhelés módja
                <Select value={d.load_mode} onChange={(e) => set({ load_mode: e.target.value as Draft['load_mode'] })}>{Object.entries(LOAD_MODES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
              </label>
              <label className="flex flex-col gap-1 text-sm font-semibold">Nehézség
                <Select value={d.difficulty ?? 2} onChange={(e) => set({ difficulty: Number(e.target.value) })}>{Object.entries(DIFFICULTY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
              </label>
            </div>
            <Chips<Muscle> label="Másodlagos izmok" options={MUSCLES} values={d.secondary_muscles as Muscle[]} onToggle={(m) => set({ secondary_muscles: toggleIn(d.secondary_muscles as Muscle[], m) })} />
            {errors.secondary_muscles ? <FieldMessage tone="danger" role="alert">{errors.secondary_muscles}</FieldMessage> : null}
            <Chips<Requirement> label="Szükséges eszközök" options={REQUIREMENTS} values={d.equipment_requirements as Requirement[]} onToggle={(r) => set({ equipment_requirements: toggleIn(d.equipment_requirements as Requirement[], r) })} />
            <Toggle label="Egyoldalas (egy kézzel vagy egy lábbal)" checked={d.unilateral} onChange={(v) => set({ unilateral: v })} className="self-start" />
            <label className="flex flex-col gap-1 text-sm font-semibold">Végrehajtás<Textarea value={d.instructions ?? ''} onChange={(e) => set({ instructions: e.target.value })} /></label>
            <label className="flex flex-col gap-1 text-sm font-semibold">Gyakori hibák<Textarea value={d.common_errors ?? ''} onChange={(e) => set({ common_errors: e.target.value })} /></label>
            <div className="flex flex-col gap-1">
              <FieldLabel htmlFor="ex-video">Videó link (opcionális)</FieldLabel>
              <Input id="ex-video" type="url" inputMode="url" placeholder="https://" value={d.video_url ?? ''} onChange={(e) => set({ video_url: e.target.value })} aria-invalid={Boolean(errors.video_url)} />
              {errors.video_url ? <FieldMessage tone="danger" role="alert">{errors.video_url}</FieldMessage> : null}
            </div>
            <div className="flex flex-col gap-1">
              <FieldLabel htmlFor="ex-variant">Variánscsoport (opcionális)</FieldLabel>
              <Input id="ex-variant" value={d.variant_group ?? ''} onChange={(e) => set({ variant_group: e.target.value })} />
              <FieldMessage>Az azonos csoportba tartozó változatok külön statisztikát kapnak, de összetartozónak látszanak.</FieldMessage>
            </div>
            <div className="flex gap-2">
              <Button type="submit">Mentés</Button>
              <Button variant="ghost" onClick={() => navigate(-1)}>Mégse</Button>
            </div>
          </form>
        </PanelBody>
      </Panel>
    </Page>
  );
}
