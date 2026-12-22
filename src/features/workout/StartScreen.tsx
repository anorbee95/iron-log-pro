import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { usePlans } from '@/app/data/usePlans';
import { usePlannedStart } from '@/app/data/useWorkout';
import { estimateDaySeconds } from '@/domain/program/estimate';
import { dayFromSession, startWorkout } from '@/domain/workout/build';
import { emptyReview, type ReviewRatings } from '@/domain/workout/draft';
import { formatDate, formatKg, toLocalDate } from '@/lib/format';
import { Button } from '@/ui/components/button';
import { EmptyState } from '@/ui/components/empty-state';
import { FieldLabel, Select, Textarea, Toggle } from '@/ui/components/field';
import { NumberField } from '@/ui/components/number-field';
import { Page } from '@/ui/components/page';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/ui/components/panel';
import { Rating } from './controls';
import { useTable } from '@/app/data/useTable';
import { BREAK_KINDS, recentBreak } from '@/domain/body/body';
import { recoveryState } from '@/domain/lifestyle/lifestyle';
import { useCoach } from '@/app/data/useCoach';
import { AdviceCard } from '@/features/coach/CoachPage';

const STATE_HU = { complete: 'Teljes', partial: 'Részleges', spontaneous: 'Spontán' } as const;

export function StartScreen() {
  const planned = usePlannedStart();
  const breaks = useTable('interruptions');
  const coach = useCoach();
  const plans = usePlans();
  const navigate = useNavigate();
  const [preview, setPreview] = useState(false);
  const [lighter, setLighter] = useState(false);
  const [review, setReview] = useState<ReviewRatings>(emptyReview);
  const [templateDay, setTemplateDay] = useState('');
  const [copyFrom, setCopyFrom] = useState('');
  const [busy, setBusy] = useState(false);

  const templates = useMemo(() => (plans?.views ?? []).flatMap((v) => (v.config?.days ?? []).map((d) => ({ key: `${v.program.id}:${d.id}`, label: `${v.program.name} – ${d.label}`, day: d }))), [plans]);
  if (!planned || !plans) return null;
  const { ctx, next, active, week } = planned;
  const today = toLocalDate(new Date());
  const recent = [...ctx.sessions].filter((s) => s.deleted_at === null).sort((a, b) => b.started_at.localeCompare(a.started_at));
  const todays = recent.filter((s) => s.local_date === today);
  const previewDraft = preview ? planned.build({ lighterDay: lighter }) : null;
  const recovery = recoveryState(review);
  const dayRefs = new Set(next?.day.exercises.map((e) => e.exerciseRef) ?? []);
  const beforeAdvice = (coach?.visible ?? []).filter((a) => a.context === 'before' && (a.exerciseRef === null ? a.category === 'safety' || a.category === 'recovery' : dayRefs.has(a.exerciseRef))).slice(0, 2);
  const lastBreak = breaks ? recentBreak(breaks, today) : null;

  const go = async (run: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await run();
      navigate('/edzes');
    } finally {
      setBusy(false);
    }
  };
  const hasReview = Object.values(review).some((v) => v !== null);
  const startPlanned = () => go(() => planned.start({ lighterDay: lighter, ...(hasReview ? { review } : {}) }));
  const startSpontaneous = (title: string, day: Parameters<typeof startWorkout>[1]['day']) =>
    go(() => planned.begin(startWorkout(ctx.buildContext(), { source: 'spontaneous', title, programName: null, planVersionId: null, planDayRowId: null, scheduledDate: null, day, week: null, lighterDay: false })));

  const copySession = () => {
    const s = recent.find((x) => x.id === copyFrom);
    if (!s) return;
    const exs = ctx.sesEx.filter((e) => e.session_id === s.id && e.deleted_at === null && e.status !== 'skipped').sort((a, b) => a.ordinal - b.ordinal);
    const day = dayFromSession(`Másolat – ${(s.snapshot as { title?: string } | null)?.title ?? formatDate(new Date(s.started_at))}`, exs.map((e) => {
      const snap = (e.snapshot ?? {}) as { restSeconds?: number };
      const sets = ctx.sets.filter((x) => x.session_exercise_id === e.id && x.deleted_at === null).map((x) => {
        const p = (x.planned ?? {}) as { repMin?: number | null; repMax?: number | null };
        return { setType: x.set_type, reps: x.reps, loadKg: x.load_kg, repMin: p.repMin ?? null, repMax: p.repMax ?? null };
      });
      return { exerciseRef: e.exercise_ref, supersetGroup: e.superset_group, restSeconds: snap.restSeconds ?? null, sets };
    }), ctx.buildContext().uuid);
    void startSpontaneous(day.label, day);
  };

  return (
    <Page title="Edzés">
      <Panel aria-labelledby="planned-workout">
        <PanelHeader><PanelTitle id="planned-workout">Következő edzés</PanelTitle></PanelHeader>
        <PanelBody>
          {active && next ? (
            <div className="flex flex-col gap-4">
              <div>
                <p className="type-display text-[2.75rem]">{next.day.label}</p>
                <p className="text-sm text-muted">
                  {active.program.name} · {next.day.exercises.length} gyakorlat · kb. {Math.round(estimateDaySeconds(next.day) / 60)} perc (becslés)
                  {week ? ` · ${week.phase === 'deload' ? 'deload hét' : `ciklushét, RIR ${week.targetRir ?? '–'}`}` : ''}
                </p>
              </div>
              {beforeAdvice.length ? <div className="flex flex-col gap-2">{beforeAdvice.map((a) => <AdviceCard key={a.fingerprint} advice={a} compact />)}</div> : null}
              {lastBreak ? <p className="text-sm text-muted">Visszatérés: {lastBreak.kind ? BREAK_KINDS[lastBreak.kind].toLowerCase() : 'kihagyás'} ({lastBreak.start_date} – {lastBreak.end_date ?? 'folyamatban'}). A súlyjavaslatok a kihagyott napok számával óvatosabbak; döntés a tiéd.</p> : null}
              <Button size="lg" className="self-stretch sm:self-start" disabled={busy} onClick={() => void startPlanned()}>Edzés indítása</Button>
              <Toggle className="self-start" label="Előnézet és állapotfelmérés" checked={preview} onChange={setPreview} />
              {preview ? (
                <div className="flex flex-col gap-4 border-t border-line pt-4">
                  <Toggle className="self-start" label="Könnyített nap (kevesebb sorozat, kisebb súly)" checked={lighter} onChange={setLighter} />
                  <ol className="flex flex-col divide-y divide-line rounded-[var(--radius-control)] border border-line">
                    {previewDraft?.exercises.map((e) => {
                      const work = e.sets.filter((s) => s.setType === 'work');
                      const first = work[0];
                      return (
                        <li key={e.id} className="px-3 py-2">
                          <p className="font-semibold">{e.nameHu}</p>
                          <p className="text-sm text-muted">
                            {work.length} × {first?.planned.repMin === first?.planned.repMax ? first?.planned.repMin : `${first?.planned.repMin ?? '–'}–${first?.planned.repMax ?? '–'}`}
                            {first?.planned.targetRir ? ` · RIR ${first.planned.targetRir}` : ''}
                            {first?.loadKg != null ? ` · betöltve ${formatKg(first.loadKg)}` : ''}
                            {e.previousWeightKg !== null ? ` · előző ${formatKg(e.previousWeightKg)}` : ''}
                          </p>
                          {e.suggestion?.loadKg != null ? <p className="text-sm">Javaslat: {formatKg(e.suggestion.loadKg)} – {e.suggestion.reasonHu}</p> : null}
                        </li>
                      );
                    })}
                  </ol>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Rating label="Energia" low="alacsony" high="magas" value={review.energy} onChange={(v) => setReview((r) => ({ ...r, energy: v }))} />
                    <Rating label="Alvásminőség" low="rossz" high="kiváló" value={review.sleepQuality} onChange={(v) => setReview((r) => ({ ...r, sleepQuality: v }))} />
                    <Rating label="Izomláz" low="nincs" high="erős" value={review.soreness} onChange={(v) => setReview((r) => ({ ...r, soreness: v }))} />
                    <Rating label="Stressz" low="alacsony" high="magas" value={review.stress} onChange={(v) => setReview((r) => ({ ...r, stress: v }))} />
                    <NumberField label="Alvás (óra)" allowEmpty value={review.sleepHours} onChange={(v) => setReview((r) => ({ ...r, sleepHours: v !== null && v >= 0 && v <= 24 ? v : null }))} />
                  </div>
                  <label className="flex flex-col gap-1 text-sm font-semibold">Kényelmetlenség, megjegyzés (opcionális)
                    <Textarea value={review.discomfortNote ?? ''} onChange={(e) => setReview((r) => ({ ...r, discomfortNote: e.target.value || null }))} />
                  </label>
                  <div role="status" className="rounded-[var(--radius-control)] border border-line px-3 py-2 text-sm">
                    <p>{recovery.textHu}</p>
                    {recovery.suggestLighter && !lighter ? <Button variant="secondary" className="mt-2" onClick={() => setLighter(true)}>Könnyített nap elfogadása</Button> : null}
                  </div>
                  <p className="text-xs text-muted">Az állapotfelmérés opcionális és csak edzésnapon jelenik meg; a mentett értékek az edzéssel együtt kerülnek a naplóba. Kényelmetlenségre az alkalmazás nem ad diagnózist.</p>
                </div>
              ) : null}
            </div>
          ) : (
            <EmptyState title="Nincs aktív edzésterv" action={<Button asChild size="lg"><Link to="/edzesterv">Edzésterv megnyitása</Link></Button>}>
              Spontán edzést terv nélkül is indíthatsz lent.
            </EmptyState>
          )}
        </PanelBody>
      </Panel>

      <Panel aria-labelledby="spontaneous">
        <PanelHeader><PanelTitle id="spontaneous">Spontán edzés</PanelTitle></PanelHeader>
        <PanelBody className="flex flex-col gap-4">
          <p className="text-sm text-muted">Nem lépteti a tervet és nem számít a tervteljesítésbe.</p>
          <Button variant="secondary" className="self-start" disabled={busy} onClick={() => void startSpontaneous('Spontán edzés', null)}>Üres edzés</Button>
          {templates.length ? (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <FieldLabel htmlFor="tpl">Sablonból (edzésnap)</FieldLabel>
                <Select id="tpl" value={templateDay} onChange={(e) => setTemplateDay(e.target.value)}>
                  <option value="">Válassz napot…</option>
                  {templates.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
                </Select>
              </div>
              <Button variant="secondary" disabled={!templateDay || busy} onClick={() => { const t = templates.find((x) => x.key === templateDay); if (t) void startSpontaneous(t.day.label, t.day); }}>Indítás sablonból</Button>
            </div>
          ) : null}
          {recent.length ? (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <FieldLabel htmlFor="copy">Korábbi edzés másolása</FieldLabel>
                <Select id="copy" value={copyFrom} onChange={(e) => setCopyFrom(e.target.value)}>
                  <option value="">Válassz edzést…</option>
                  {recent.slice(0, 20).map((s) => <option key={s.id} value={s.id}>{formatDate(new Date(s.started_at))} – {(s.snapshot as { title?: string } | null)?.title ?? 'Edzés'}</option>)}
                </Select>
              </div>
              <Button variant="secondary" disabled={!copyFrom || busy} onClick={copySession}>Indítás másolatként</Button>
            </div>
          ) : null}
        </PanelBody>
      </Panel>

      {todays.length ? (
        <Panel aria-labelledby="today-sessions">
          <PanelHeader><PanelTitle id="today-sessions">Mai edzések</PanelTitle></PanelHeader>
          <PanelBody>
            <ul className="flex flex-col divide-y divide-line">
              {todays.map((s) => (
                <li key={s.id}>
                  <Link to={`/edzes/${s.id}`} className="flex min-h-11 items-center justify-between gap-3 py-2">
                    <span className="font-semibold">{(s.snapshot as { title?: string } | null)?.title ?? 'Edzés'}</span>
                    <span className="text-sm text-muted">{STATE_HU[s.state]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </PanelBody>
        </Panel>
      ) : null}
    </Page>
  );
}
