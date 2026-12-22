import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { useData } from '@/app/data/DataProvider';
import { usePlans } from '@/app/data/usePlans';
import { useTrainingContext, useWorkoutDraft } from '@/app/data/useWorkout';
import { barbellSetup } from '@/domain/equipment/inventory';
import { rankSubstitutions } from '@/domain/exercise/catalog';
import { configOf, saveVersion } from '@/domain/program/repository';
import { adHocExercise, previousWorkWeight } from '@/domain/workout/build';
import { addExercise, substituteExercise, type DraftExercise, type WorkoutDraft } from '@/domain/workout/draft';
import { DRAFT_KEY, setReview } from '@/domain/workout/draft';
import { missingWorkSets, sessionRecords } from '@/domain/workout/finish';
import { ExercisePicker } from '@/features/exercises/ExercisePicker';
import { Button } from '@/ui/components/button';
import { FieldMessage, Textarea, Toggle } from '@/ui/components/field';
import { Page } from '@/ui/components/page';
import { Sheet } from '@/ui/components/sheet';
import { ActiveWorkout, type WorkoutTools } from './ActiveWorkout';
import { Rating } from './controls';
import { StartScreen } from './StartScreen';

export function WorkoutPage() {
  const { draft, apply } = useWorkoutDraft();
  if (draft === undefined) return null;
  return draft ? <ActiveWorkoutPage draft={draft} apply={apply} /> : <StartScreen />;
}

function ActiveWorkoutPage({ draft, apply }: { draft: WorkoutDraft; apply: ReturnType<typeof useWorkoutDraft>['apply'] }) {
  const { store } = useData();
  const ctx = useTrainingContext();
  const plans = usePlans();
  const navigate = useNavigate();
  const [swapFor, setSwapFor] = useState<DraftExercise | null>(null);
  const [permanent, setPermanent] = useState(false);
  const [adding, setAdding] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const tools = useMemo<WorkoutTools | null>(() => {
    if (!ctx) return null;
    return {
      achievable: (e) => ctx.achievableFor(e.exerciseRef),
      barbell: (e) => barbellSetup(ctx.catalog.equipment, e.implement),
      pattern: (e) => ctx.byId.get(e.exerciseRef)?.pattern ?? null,
      autoTimer: ctx.autoTimer,
      coachEnabled: ctx.coachEnabled,
      incrementKg: ctx.method.config.incrementKg,
      uuid: store.ctx.uuid,
    };
  }, [ctx, store]);
  if (!ctx || !tools || !plans) return null;

  const swapTarget = swapFor ? ctx.byId.get(swapFor.substituteOf ?? swapFor.exerciseRef) : undefined;
  const alternatives = swapTarget ? rankSubstitutions(swapTarget, ctx.catalog.entries, ctx.catalog.caps) : [];

  const doSwap = async (ref: string) => {
    if (!swapFor) return;
    const entry = ctx.byId.get(ref);
    if (!entry) return;
    apply((d, n) => substituteExercise(d, swapFor.id, { exerciseRef: entry.id, nameHu: entry.nameHu, implement: entry.implement, unilateral: entry.unilateral, loadMode: entry.loadMode, previousWeightKg: previousWorkWeight(ctx.history.get(entry.id), entry.loadMode).kg }, n));
    if (permanent && swapFor.planExerciseId && draft.planVersionId) {
      // Permanent swap = a new plan version the user explicitly asked for; history stays untouched.
      const version = plans.versions.find((v) => v.id === draft.planVersionId);
      const view = plans.views.find((v) => v.program.id === version?.program_id);
      const original = swapFor.substituteOf ?? swapFor.exerciseRef;
      if (view?.version && view.config) {
        const config = configOf(view.version);
        const next = { ...config, days: config.days.map((day) => (day.id !== draft.daySnapshot?.id && day.label !== draft.daySnapshot?.label ? day : { ...day, exercises: day.exercises.map((x) => (x.id === swapFor.planExerciseId || x.exerciseRef === original ? { ...x, exerciseRef: entry.id } : x)) })) };
        await saveVersion(store, view.program, next, (r) => ctx.byId.get(r), store.ctx.uuid, `Gyakorlatcsere: ${swapFor.nameHu} → ${entry.nameHu}`);
        setMessage(`A tervben is cserélve (új tervverzió): ${entry.nameHu}.`);
      }
    }
    setSwapFor(null);
    setPermanent(false);
  };

  const missing = missingWorkSets(draft);
  const finish = async () => {
    const now = Date.now();
    const items = sessionRecords(draft, now);
    await store.putBatch(items, { deleteDraft: DRAFT_KEY });
    navigate(`/edzes/${draft.id}`, { replace: true });
  };

  return (
    <Page title={draft.title} lead={draft.programName ?? 'Spontán edzés'}>
      {message ? <FieldMessage role="status" tone="success">{message}</FieldMessage> : null}
      <ActiveWorkout draft={draft} apply={apply} tools={tools} onSwap={(e) => setSwapFor(e)} onAddExercise={() => setAdding(true)} onFinish={() => setFinishing(true)} onDiscard={() => setDiscarding(true)} />

      <Sheet open={swapFor !== null} onOpenChange={(o) => { if (!o) setSwapFor(null); }} title="Gyakorlatcsere" description="Alapból csak erre az edzésre cserél; a korábbi edzések változatlanok.">
        {swapFor?.planExerciseId && draft.planVersionId ? <Toggle className="mb-3" label="Végleges csere a tervben is" checked={permanent} onChange={setPermanent} /> : null}
        {alternatives.length ? (
          <ul className="mb-4 flex flex-col divide-y divide-line rounded-[var(--radius-control)] border border-line">
            {alternatives.map((a) => (
              <li key={a.entry.id}>
                <button type="button" className="flex w-full flex-col px-3 py-2 text-left hover:bg-raised/60" onClick={() => void doSwap(a.entry.id)}>
                  <span className="font-semibold">{a.entry.nameHu}</span>
                  <span className="text-sm text-muted">{a.reasons.join(' · ')}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="mb-4 text-sm text-muted">Nincs rangsorolt alternatíva a felszereléseddel. Választhatsz a teljes listából.</p>}
        <ExercisePicker entries={ctx.catalog.entries} caps={ctx.catalog.caps} onSelect={(e) => void doSwap(e.id)} />
      </Sheet>

      <Sheet open={adding} onOpenChange={setAdding} title="Gyakorlat hozzáadása">
        <ExercisePicker entries={ctx.catalog.entries} caps={ctx.catalog.caps} onSelect={(entry) => {
          const ex = adHocExercise(ctx.buildContext(), entry);
          if (ex) apply((d, n) => addExercise(d, ex, n));
          setAdding(false);
        }} />
      </Sheet>

      <Sheet open={finishing} onOpenChange={setFinishing} title="Edzés befejezése">
        <div className="flex flex-col gap-4">
          {missing > 0 && draft.source === 'plan' ? (
            <FieldMessage tone="danger">{missing} munkasorozat hiányzik. Az edzés részlegesként kerül mentésre; a hiányzó sorozat nem számít teljesítettnek.</FieldMessage>
          ) : <FieldMessage>Minden tervezett munkasorozat kész.</FieldMessage>}
          <p className="text-sm text-muted">Opcionális értékelés:</p>
          <Rating label="Fáradtság" low="alig" high="nagyon" value={draft.review.fatigue} onChange={(v) => apply((d, n) => setReview(d, { fatigue: v }, n))} />
          <Rating label="Közérzet" low="rossz" high="kiváló" value={draft.review.wellbeing} onChange={(v) => apply((d, n) => setReview(d, { wellbeing: v }, n))} />
          <label className="flex flex-col gap-1 text-sm font-semibold">Jegyzet
            <Textarea value={draft.review.notes ?? ''} onChange={(e) => apply((d, n) => setReview(d, { notes: e.target.value }, n))} />
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setFinishing(false)}>Vissza</Button>
            <Button onClick={() => void finish()}>{missing > 0 && draft.source === 'plan' ? 'Mentés részlegesként' : 'Mentés'}</Button>
          </div>
        </div>
      </Sheet>

      <Sheet open={discarding} onOpenChange={setDiscarding} title="Edzés elvetése" description="A folyamatban lévő edzés minden rögzített adata törlődik erről az eszközről. Ez nem vonható vissza.">
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDiscarding(false)}>Mégsem</Button>
          <Button variant="danger" onClick={() => void store.deleteDraft(DRAFT_KEY).then(() => setDiscarding(false))}>Elvetés</Button>
        </div>
      </Sheet>
    </Page>
  );
}
