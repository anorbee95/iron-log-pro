import { ArrowDown, ArrowUp, Check, ChevronDown, Copy, Pause, Play, Plus, Repeat2, SkipForward, Timer, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { DraftExercise, DraftSet, WorkoutDraft } from '@/domain/workout/draft';
import {
  addSet, addWarmups, adjustRest, applySuggestion, completeSet, copyPreviousSet, elapsedSeconds, focusSet, moveExercise, orderedSets, partnerOf, pauseWorkout,
  progress, removeSet, reopenSet, restRemaining, resumeWorkout, setFocus, setRestSeconds, skipExercise, startRest, startSet, updateSet,
} from '@/domain/workout/draft';
import { defaultWarmupCount, suggestWarmups } from '@/domain/workout/warmup';
import type { Pattern } from '@/domain/exercise/taxonomy';
import { plateBreakdown, nearestAchievable, type Stock } from '@/engine/weights';
import { nextSetHint } from '@/engine/coach';
import { rirValue } from '@/engine/types';
import { cn } from '@/lib/cn';
import { formatDuration, formatKg, formatNumber } from '@/lib/format';
import { useNow } from '@/app/data/useWorkout';
import { Button } from '@/ui/components/button';
import { Sheet } from '@/ui/components/sheet';
import { RirPicker, Stepper } from './controls';

export interface WorkoutTools {
  achievable: (e: DraftExercise) => number[];
  barbell: (e: DraftExercise) => { barKg: number; plates: Stock[] } | null;
  pattern: (e: DraftExercise) => Pattern | null;
  autoTimer: boolean;
  uuid: () => string;
  /** Iron Coach on: show next-set hints from the previous set's deviation. */
  coachEnabled: boolean;
  incrementKg: number;
}

type Apply = (change: (d: WorkoutDraft, now: number) => WorkoutDraft) => void;

interface Props {
  draft: WorkoutDraft;
  apply: Apply;
  tools: WorkoutTools;
  onSwap: (e: DraftExercise) => void;
  onAddExercise: () => void;
  onFinish: () => void;
  onDiscard: () => void;
}

const LOAD_LABEL: Record<DraftExercise['loadMode'], string> = { external: 'Súly', bodyweight: 'Súly', bodyweight_added: 'Plusz súly', bodyweight_assisted: 'Rásegítés' };

const targetText = (s: DraftSet) => {
  const p = s.planned;
  const reps = p.repMin !== null && p.repMax !== null ? (p.repMin === p.repMax ? `${p.repMin}` : `${p.repMin}–${p.repMax}`) : null;
  return [reps ? `${reps} ism.` : null, p.targetRir ? `RIR ${p.targetRir}` : null, p.weightKg !== null ? formatKg(p.weightKg) : null].filter(Boolean).join(' · ') || 'Nincs cél';
};

const actualText = (e: DraftExercise, s: DraftSet) =>
  [e.loadMode !== 'bodyweight' && s.loadKg !== null ? formatKg(s.loadKg) : e.loadMode === 'bodyweight' ? 'saját testsúly' : null, s.reps !== null ? `× ${s.reps}` : null, s.rir ? `RIR ${s.rir}` : null, s.failed ? 'bukás' : null].filter(Boolean).join(' ') || 'Kész, adat nélkül – koppints a javításhoz';

export function ActiveWorkout({ draft, apply, tools, onSwap, onAddExercise, onFinish, onDiscard }: Props) {
  // The ticking clock may be up to a second older than the latest change; never show time before it.
  const now = Math.max(useNow(1000), Date.parse(draft.updatedAt));
  const elapsed = elapsedSeconds(draft, now);
  const p = progress(draft);
  const remaining = restRemaining(draft, now);
  return (
    <div className="flex flex-col gap-3 pb-20">
      <div className="sticky top-0 z-20 -mx-4 flex items-center gap-2 border-b border-line bg-bg/95 px-4 py-2 backdrop-blur lg:-mx-8 lg:px-8">
        <p className="min-w-0 flex-1 text-sm text-muted">
          <span className="type-display mr-2 text-2xl text-text tabular-nums" aria-label={`Edzésidő ${formatDuration(elapsed)}`}>{formatDuration(elapsed)}</span>
          <span className="tabular-nums">{p.done}/{p.total} sorozat</span>
          {draft.pausedAt ? <span className="ml-2 font-semibold text-warning">Szünetel</span> : null}
        </p>
        <Button variant="ghost" size="icon" aria-label={draft.pausedAt ? 'Edzés folytatása' : 'Edzés szüneteltetése'} onClick={() => apply(draft.pausedAt ? resumeWorkout : pauseWorkout)}>
          {draft.pausedAt ? <Play aria-hidden /> : <Pause aria-hidden />}
        </Button>
        <Button onClick={onFinish}>Befejezés</Button>
      </div>
      {draft.daySnapshot?.timeLimitMinutes && elapsed > draft.daySnapshot.timeLimitMinutes * 60 ? <p role="status" className="text-sm text-warning">Az időkeret ({draft.daySnapshot.timeLimitMinutes} perc) letelt. Folytathatod; a mentés nem változik.</p> : null}
      {draft.lighterDay || draft.deloadWeek ? <p className="text-sm text-muted">{draft.deloadWeek ? 'Deload hét: csökkentett volumen és súly.' : 'Könnyített nap: csökkentett volumen és súly.'}</p> : null}

      <ol className="flex flex-col gap-2">
        {draft.exercises.map((e, i) => (
          <li key={e.id}>
            <ExerciseCard draft={draft} exercise={e} index={i} apply={apply} tools={tools} onSwap={() => onSwap(e)} />
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={onAddExercise}><Plus aria-hidden />Gyakorlat hozzáadása</Button>
        {!tools.autoTimer && !draft.rest ? (
          <Button variant="secondary" onClick={() => { const ex = draft.exercises.find((x) => x.id === draft.focus?.exerciseId); apply((d, n) => startRest(d, ex?.restSeconds ?? 150, n)); }}>
            <Timer aria-hidden />Pihenő indítása
          </Button>
        ) : null}
        <Button variant="ghost" className="text-danger" onClick={onDiscard}>Edzés elvetése</Button>
      </div>

      {remaining !== null ? <RestBar remaining={remaining} apply={apply} /> : null}
    </div>
  );
}

/** One-line sticky rest countdown (spec 4.25–29): −15 / +15 / Stop, no sound or vibration. */
function RestBar({ remaining, apply }: { remaining: number; apply: Apply }) {
  return (
    <div role="timer" aria-label="Pihenőidő" className="fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 border-t border-line-strong bg-raised/95 backdrop-blur lg:bottom-0 lg:left-[248px]">
      <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-1.5">
        <span className="min-w-0 flex-1 text-sm text-muted">Pihenő <span className="type-display ml-1 text-3xl text-text tabular-nums">{formatDuration(remaining)}</span></span>
        <Button variant="secondary" className="px-3" aria-label="Pihenő 15 másodperccel rövidebb" onClick={() => apply((d, n) => adjustRest(d, -15, n))}>−15</Button>
        <Button variant="secondary" className="px-3" aria-label="Pihenő 15 másodperccel hosszabb" onClick={() => apply((d, n) => adjustRest(d, 15, n))}>+15</Button>
        <Button className="px-4" aria-label="Pihenő vége, indul a következő sorozat" onClick={() => apply((d, n) => startSet(d, n))}>Stop</Button>
      </div>
    </div>
  );
}

function ExerciseCard({ draft, exercise: e, index, apply, tools, onSwap }: { draft: WorkoutDraft; exercise: DraftExercise; index: number; apply: Apply; tools: WorkoutTools; onSwap: () => void }) {
  const open = draft.focus?.exerciseId === e.id;
  const work = e.sets.filter((s) => s.setType === 'work');
  const doneWork = work.filter((s) => s.done).length;
  const warmups = orderedSets(e).filter((s) => s.setType === 'warmup');
  const partner = partnerOf(draft, e);
  const groupIndex = partner ? draft.exercises.filter((x) => x.supersetGroup === e.supersetGroup).findIndex((x) => x.id === e.id) + 1 : 0;
  const [restOpen, setRestOpen] = useState(false);
  const [warmOpen, setWarmOpen] = useState(false);
  const achievable = tools.achievable(e);
  const firstWorkKg = work[0]?.loadKg ?? null;
  const suggestedWarmups = warmups.length === 0 ? suggestWarmups(firstWorkKg, defaultWarmupCount(e.implement, tools.pattern(e), firstWorkKg), achievable) : [];
  const finished = !e.skipped && work.length > 0 && doneWork >= Math.max(work.length, e.planned.workSets);

  return (
    <section aria-label={e.nameHu} className={cn('rounded-[var(--radius-panel)] border bg-surface', open ? 'border-line-strong' : 'border-line', e.skipped && 'opacity-60')}>
      <button type="button" aria-expanded={open} onClick={() => apply((d, n) => setFocus(d, e.id, n))} className="flex w-full items-center gap-3 px-4 py-3 text-left">
        <span className={cn('inline-flex size-8 shrink-0 items-center justify-center rounded-full border text-sm font-semibold tabular-nums', finished ? 'motion-pop border-accent-ink bg-accent text-on-accent' : 'border-line-strong text-muted')}>
          {finished ? <Check aria-hidden className="size-4" /> : index + 1}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-semibold leading-tight">{e.nameHu}</span>
          <span className="block text-sm text-muted">
            {e.skipped ? 'Kihagyva' : `${doneWork}/${Math.max(work.length, e.planned.workSets)} munkasorozat`}
            {partner ? ` · Szuperszett ${groupIndex}/2` : ''}
            {e.substituteOf ? ' · csere' : ''}
          </span>
        </span>
        <ChevronDown aria-hidden className={cn('size-5 shrink-0 text-muted transition-transform', open && 'rotate-180')} />
      </button>

      {open && !e.skipped ? (
        <div className="flex flex-col gap-3 border-t border-line px-4 pb-4 pt-3">
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <span className="text-muted">Előző: <span className="font-semibold text-text">{e.previousWeightKg !== null ? formatKg(e.previousWeightKg) : e.loadMode === 'bodyweight' ? 'saját testsúly' : 'nincs adat'}</span></span>
            <span className="text-muted">Pihenő: <span className="font-semibold text-text">{formatDuration(e.restSeconds)}</span></span>
          </div>
          {e.suggestion && e.suggestion.loadKg !== null ? (
            <div className={cn('flex flex-wrap items-center gap-2 rounded-[var(--radius-control)] border px-3 py-2 text-sm', e.suggestion.largeJump ? 'border-warning/60' : 'border-line')}>
              <p className="min-w-0 flex-1">
                <span className="font-semibold">Javaslat: {formatKg(e.suggestion.loadKg)}</span>
                <span className="block text-muted">{e.suggestion.reasonHu}{e.suggestion.largeJump ? ' A lépés nagyobb a szokásosnál.' : ''}</span>
              </p>
              <Button variant="secondary" onClick={() => apply((d, n) => applySuggestion(d, e.id, n))}>Alkalmazás erre az edzésre</Button>
            </div>
          ) : null}

          {warmups.length > 0 ? (
            <div className="rounded-[var(--radius-control)] border border-line">
              <button type="button" aria-expanded={warmOpen} onClick={() => setWarmOpen((v) => !v)} className="flex h-11 w-full items-center gap-2 px-3 text-sm font-semibold">
                <span className="flex-1 text-left">Bemelegítés ({warmups.filter((s) => s.done).length}/{warmups.length})</span>
                <ChevronDown aria-hidden className={cn('size-4 text-muted', warmOpen && 'rotate-180')} />
              </button>
              {warmOpen || warmups.some((s) => s.id === draft.focus?.setId) ? (
                <ol className="flex flex-col border-t border-line">{warmups.map((s, i) => <SetRow key={s.id} draft={draft} e={e} s={s} label={`B${i + 1}`} apply={apply} tools={tools} />)}</ol>
              ) : null}
            </div>
          ) : suggestedWarmups.length > 0 ? (
            <Button variant="ghost" className="self-start" onClick={() => apply((d, n) => addWarmups(d, e.id, suggestedWarmups, suggestedWarmups.map(() => tools.uuid()), n))}>
              <Plus aria-hidden />Bemelegítés javaslat ({suggestedWarmups.map((w) => formatNumber(w.loadKg)).join(' / ')} kg)
            </Button>
          ) : null}

          <ol className="flex flex-col rounded-[var(--radius-control)] border border-line">
            {work.map((s, i) => <SetRow key={s.id} draft={draft} e={e} s={s} label={String(i + 1)} apply={apply} tools={tools} />)}
          </ol>
          <div className="flex flex-wrap gap-1">
            <Button variant="ghost" onClick={() => apply((d, n) => addSet(d, e.id, 'work', tools.uuid(), n))}><Plus aria-hidden />Sorozat</Button>
            <Button variant="ghost" aria-label="Gyakorlat feljebb" size="icon" onClick={() => apply((d, n) => moveExercise(d, e.id, -1, n))}><ArrowUp aria-hidden /></Button>
            <Button variant="ghost" aria-label="Gyakorlat lejjebb" size="icon" onClick={() => apply((d, n) => moveExercise(d, e.id, 1, n))}><ArrowDown aria-hidden /></Button>
            <Button variant="ghost" onClick={onSwap}><Repeat2 aria-hidden />Csere</Button>
            <Button variant="ghost" onClick={() => setRestOpen(true)}><Timer aria-hidden />Pihenő</Button>
            <Button variant="ghost" onClick={() => apply((d, n) => skipExercise(d, e.id, true, n))}><SkipForward aria-hidden />Kihagyás</Button>
          </div>
          <Sheet open={restOpen} onOpenChange={setRestOpen} title="Pihenőidő" description={`${e.nameHu}: ez az érték csak erre az edzésre érvényes.`}>
            <div className="grid grid-cols-4 gap-2">
              {[60, 90, 120, 150, 180, 240, 300, 0].map((sec) => (
                <Button key={sec} variant={e.restSeconds === sec ? 'primary' : 'secondary'} onClick={() => { apply((d, n) => setRestSeconds(d, e.id, sec, n)); setRestOpen(false); }}>
                  {sec === 0 ? 'Nincs' : formatDuration(sec)}
                </Button>
              ))}
            </div>
          </Sheet>
        </div>
      ) : null}
      {open && e.skipped ? (
        <div className="border-t border-line px-4 py-3">
          <Button variant="secondary" onClick={() => apply((d, n) => skipExercise(d, e.id, false, n))}>Visszavétel</Button>
        </div>
      ) : null}
    </section>
  );
}

function SetRow({ draft, e, s, label, apply, tools }: { draft: WorkoutDraft; e: DraftExercise; s: DraftSet; label: string; apply: Apply; tools: WorkoutTools }) {
  const focused = draft.focus?.setId === s.id;
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const expanded = focused || editing;
  const achievable = tools.achievable(e);
  const bar = tools.barbell(e);
  const plates = bar && s.loadKg !== null ? plateBreakdown(bar.barKg, bar.plates, s.loadKg) : null;
  const prevWork = s.setType === 'work' ? orderedSets(e).filter((x) => x.setType === 'work').slice(0, orderedSets(e).filter((x) => x.setType === 'work').findIndex((x) => x.id === s.id)).reverse().find((x) => x.done) : undefined;
  const hint = tools.coachEnabled && prevWork && e.loadMode === 'external' ? nextSetHint({ loadKg: prevWork.loadKg, rir: rirValue(prevWork.rir), failed: prevWork.failed }, rirValue(s.planned.targetRir), achievable, tools.incrementKg) : null;
  const restLabel = s.done && s.restSeconds !== null ? `pihenő ${formatDuration(s.restSeconds)}` : null;
  const stepLoad = (dir: -1 | 1) => {
    const cur = s.loadKg ?? (dir > 0 ? 0 : 0);
    const next = achievable.length ? nearestAchievable(achievable, cur + dir * 0.001, dir > 0 ? 'up' : 'down') : Math.max(0, cur + dir);
    apply((d, n) => updateSet(d, e.id, s.id, { loadKg: next ?? cur }, n));
  };
  const tryRemove = () => (s.done ? setConfirmDelete(true) : apply((d, n) => removeSet(d, e.id, s.id, n)));

  if (!expanded) {
    return (
      <li className="border-b border-line last:border-b-0">
        <button type="button" onClick={() => (s.done ? setEditing(true) : apply((d, n) => focusSet(d, e.id, s.id, n)))}
          aria-label={`${label}. sorozat ${s.done ? 'javítása' : 'megnyitása'}`} className="flex min-h-11 w-full items-center gap-3 px-3 py-2 text-left">
          <span className={cn('inline-flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold', s.done ? 'motion-pop bg-accent text-on-accent' : 'border border-line-strong text-muted')}>
            {s.done ? <Check aria-hidden className="size-4" /> : label}
          </span>
          <span className={cn('min-w-0 flex-1 text-[15px]', !s.done && 'text-muted')}>{s.done ? actualText(e, s) : targetText(s)}</span>
          {restLabel ? <span className="text-xs text-muted">{restLabel}</span> : null}
        </button>
      </li>
    );
  }

  return (
    <li aria-label={`${label}. sorozat`} className={cn('flex flex-col gap-3 border-b border-line px-3 py-3 last:border-b-0', focused && 'bg-raised/50')}>
      <div className="flex items-center gap-2">
        <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-accent-ink text-xs font-semibold">{label}</span>
        <span className="min-w-0 flex-1 text-sm text-muted">Cél: {targetText(s)}</span>
        <Button variant="ghost" size="icon" aria-label="Előző sorozat másolása" onClick={() => apply((d, n) => copyPreviousSet(d, e.id, s.id, n))}><Copy aria-hidden /></Button>
        <Button variant="ghost" size="icon" aria-label="Sorozat törlése" onClick={tryRemove}><Trash2 aria-hidden /></Button>
      </div>
      <div className={cn('grid gap-2', e.loadMode === 'bodyweight' ? 'grid-cols-1' : 'grid-cols-2')}>
        {e.loadMode !== 'bodyweight' ? (
          <Stepper label={`${LOAD_LABEL[e.loadMode]}${e.implement === 'dumbbell' || e.implement === 'kettlebell' ? ' (db)' : ''}`} suffix="kg" value={s.loadKg} onChange={(v) => apply((d, n) => updateSet(d, e.id, s.id, { loadKg: v }, n))} onStep={stepLoad} />
        ) : null}
        <Stepper label={e.unilateral ? 'Ismétlés / oldal' : 'Ismétlés'} integer value={s.reps} onChange={(v) => apply((d, n) => updateSet(d, e.id, s.id, { reps: v }, n))} onStep={(dir) => apply((d, n) => updateSet(d, e.id, s.id, { reps: Math.max(0, (s.reps ?? (s.planned.repMax ?? 0)) + (s.reps === null ? 0 : dir)) }, n))} />
      </div>
      {hint && !s.done && hint.kg !== s.loadKg ? (
        <div className="flex flex-wrap items-center gap-2 rounded-[var(--radius-control)] border border-line px-3 py-2 text-sm">
          <span className="min-w-0 flex-1">Javaslat erre a sorozatra: <span className="font-semibold">{formatKg(hint.kg)}</span> <span className="text-muted">– {hint.reasonHu}</span></span>
          <Button variant="secondary" onClick={() => apply((d, n) => updateSet(d, e.id, s.id, { loadKg: hint.kg }, n))}>Alkalmaz</Button>
        </div>
      ) : null}
      {plates && plates.length > 0 ? <p className="-mt-1 text-xs text-muted">Oldalanként: {plates.map((x) => formatNumber(x)).join(' + ')} kg</p> : null}
      {s.setType === 'work' ? (
        <RirPicker value={s.rir} onChange={(v) => apply((d, n) => updateSet(d, e.id, s.id, { rir: v }, n))} failed={s.failed} onFailed={(v) => apply((d, n) => updateSet(d, e.id, s.id, { failed: v }, n))} />
      ) : null}
      <div className="flex gap-2">
        {s.done ? (
          <>
            <Button variant="secondary" onClick={() => { apply((d, n) => reopenSet(d, e.id, s.id, n)); setEditing(false); }}>Újranyitás</Button>
            <Button className="flex-1" onClick={() => setEditing(false)}>Kész</Button>
          </>
        ) : (
          <>
            {!s.startedAt ? <Button variant="secondary" onClick={() => apply((d, n) => startSet(d, n, { exerciseId: e.id, setId: s.id }))}>Kezdés</Button> : null}
            <Button size="lg" className="flex-1" aria-label={`${label}. sorozat kész`} onClick={() => apply((d, n) => completeSet(d, e.id, s.id, n, { autoTimer: tools.autoTimer }))}>
              <Check aria-hidden />Kész
            </Button>
          </>
        )}
      </div>
      <Sheet open={confirmDelete} onOpenChange={setConfirmDelete} title="Sorozat törlése" description="Ez a sorozat már teljesítve van. Biztosan törlöd?">
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmDelete(false)}>Mégsem</Button>
          <Button variant="danger" onClick={() => { apply((d, n) => removeSet(d, e.id, s.id, n, true)); setConfirmDelete(false); }}>Törlés</Button>
        </div>
      </Sheet>
    </li>
  );
}
