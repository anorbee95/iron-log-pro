import { AlertTriangle, Info, Lightbulb } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useData } from '@/app/data/DataProvider';
import { useCoach } from '@/app/data/useCoach';
import type { RecommendationsRow } from '@/data/schema/types.gen';
import { acceptAdvice, acceptedHistory, canUndo, decideAdvice, undoAdvice } from '@/domain/coach/lifecycle';
import { addDays } from '@/domain/stats/metrics';
import { applyPatch, CATEGORY_HU, COACH_RULE_VERSION, simulatePlan, simulationDiff, type Advice } from '@/engine/coach';
import { e1rm } from '@/engine/strength';
import { formatDuration, formatKg } from '@/lib/format';
import { cn } from '@/lib/cn';
import { Button } from '@/ui/components/button';
import { FieldMessage, Textarea } from '@/ui/components/field';
import { Page } from '@/ui/components/page';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/ui/components/panel';
import { Segmented } from '@/ui/components/segmented';
import { Sheet } from '@/ui/components/sheet';
import { InfoLink } from '@/features/knowledge/InfoLink';

/** Before/after values in words (weights, sets, rest, exercise names). */
function kv(o: Record<string, unknown> | null): string {
  if (!o) return '–';
  const parts = Object.entries(o).map(([k, v]) => {
    if (v === null || v === undefined) return null;
    if (k === 'kg' && typeof v === 'number') return formatKg(v);
    if (k === 'sets') return `${String(v)} sorozat`;
    if (k === 'seconds' && typeof v === 'number') return formatDuration(v);
    if (k === 'exercise') return String(v);
    return null;
  }).filter(Boolean);
  return parts.length ? parts.join(', ') : '–';
}

const CONF_HU = { low: 'alacsony bizonyosság', medium: 'közepes bizonyosság', high: 'magas bizonyosság' } as const;
const SEV = { info: { label: 'Információ', Icon: Info }, recommendation: { label: 'Ajánlás', Icon: Lightbulb }, warning: { label: 'Kiemelt figyelmeztetés', Icon: AlertTriangle } } as const;

export function CoachPage() {
  const coach = useCoach();
  const [tab, setTab] = useState<'advice' | 'history' | 'log'>('advice');
  if (!coach) return null;
  return (
    <Page title="Iron Coach" lead="Helyi szabályokkal készült javaslatok. Semmi nem változik a tervben jóváhagyás nélkül.">
      <div className="flex items-center gap-2"><InfoLink slug="iron-coach" label="Hogyan dolgozik az Iron Coach?" /><span className="text-sm text-muted">Hogyan dolgozik az Iron Coach?</span></div>
      <Segmented label="Nézet" value={tab} onChange={setTab} options={[{ value: 'advice', label: 'Ajánlások' }, { value: 'history', label: 'Elfogadottak' }, { value: 'log', label: 'Fejlesztői napló' }]} />
      {!coach.enabled ? (
        <p className="rounded-[var(--radius-control)] border border-line p-3 text-sm text-muted">Az Iron Coach ki van kapcsolva (Edzésterv → Módszertan). Új javaslat nem készül; az elfogadott ajánlások története megmaradt.</p>
      ) : null}
      {tab === 'advice' ? <AdviceList /> : tab === 'history' ? <History /> : <DevLog />}
    </Page>
  );
}

function AdviceList() {
  const coach = useCoach();
  const [more, setMore] = useState(false);
  const [last, setLast] = useState<RecommendationsRow | null>(null);
  const { store } = useData();
  if (!coach) return null;
  const top = coach.visible.slice(0, 3);
  const rest = coach.visible.slice(3);
  const programs = coach.stats.plans.views.map((v) => v.program);
  return (
    <>
      {last ? (
        <div role="status" className="flex flex-wrap items-center gap-2 rounded-[var(--radius-control)] border border-accent-ink px-3 py-2 text-sm">
          <span className="flex-1">Elfogadva{(last.after as { version?: number } | null)?.version ? `: a terv ${(last.after as { version: number }).version}. verziója készült` : ''}.</span>
          {canUndo(last, programs) ? <Button variant="secondary" onClick={() => void undoAdvice(store, last, programs, (r) => coach.stats.ctx.byId.get(r)).then(() => setLast(null))}>Visszavonás</Button> : null}
        </div>
      ) : null}
      {coach.enabled && top.length === 0 ? <p className="text-sm text-muted">Most nincs új javaslat. Az ajánlások a rögzített edzésekből készülnek; adat nélkül nem találgat.</p> : null}
      <ol className="flex flex-col gap-3">{top.map((a) => <li key={a.fingerprint}><AdviceCard advice={a} onAccepted={setLast} /></li>)}</ol>
      {rest.length ? (
        <>
          <Button variant="ghost" className="self-start" aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Kevesebb' : `További ajánlások (${rest.length})`}</Button>
          {more ? <ol className="flex flex-col gap-3">{rest.map((a) => <li key={a.fingerprint}><AdviceCard advice={a} onAccepted={setLast} /></li>)}</ol> : null}
        </>
      ) : null}
    </>
  );
}

export function AdviceCard({ advice: a, onAccepted, compact = false }: { advice: Advice; onAccepted?: (r: RecommendationsRow) => void; compact?: boolean }) {
  const { store } = useData();
  const coach = useCoach();
  const [details, setDetails] = useState(false);
  const [preview, setPreview] = useState(false);
  const [dismiss, setDismiss] = useState(false);
  const [defer, setDefer] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  if (!coach) return null;
  const { stats } = coach;
  const lookup = (r: string) => stats.ctx.byId.get(r);
  const active = stats.plans.active;
  const S = SEV[a.severity];
  const diff = a.patch && active?.config ? simulationDiff(simulatePlan(active.config, lookup), simulatePlan(applyPatch(active.config, a.patch), lookup)) : [];
  const accept = async () => {
    setError(null);
    try {
      const rec = await acceptAdvice(store, a, active?.program ?? null, lookup);
      setPreview(false);
      onAccepted?.(rec);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Az elfogadás nem sikerült.');
    }
  };
  return (
    <article aria-label={a.titleHu} className={cn('rounded-[var(--radius-panel)] border bg-surface p-4', a.severity === 'warning' ? 'border-warning/70' : 'border-line')}>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-muted">
        <S.Icon aria-hidden className={cn('size-4', a.severity === 'warning' ? 'text-warning' : 'text-accent-ink')} />
        <span>{S.label}</span><span aria-hidden>·</span><span>{CATEGORY_HU[a.category]}</span><span aria-hidden>·</span><span>{CONF_HU[a.confidence]}</span>
      </p>
      <h3 className="mt-1 text-[17px] font-semibold leading-snug">{a.titleHu}</h3>
      <p className="mt-1 text-sm text-muted">{a.reasonHu}</p>
      {!compact ? (
        <>
          <button type="button" className="mt-1 min-h-11 text-sm font-semibold underline-offset-2 hover:underline" aria-expanded={details} onClick={() => setDetails(!details)}>{details ? 'Részletek elrejtése' : 'Részletek'}</button>
          {details ? (
            <ul className="mb-2 flex list-disc flex-col gap-0.5 pl-5 text-sm text-muted">
              {a.details.map((d) => <li key={d}>{d}</li>)}
              {a.before || a.after ? <li>Előtte: {kv(a.before)} → utána: {kv(a.after)}</li> : null}
              <li>Forrás: {a.sourceIds.length ? `${a.sourceIds.length} rögzített edzés` : 'a terv és a beállításaid'}; szabály: {a.rule} ({a.ruleVersion})</li>
              {a.suppressed.map((s) => <li key={s}>Háttérbe szorult: {s}</li>)}
            </ul>
          ) : null}
        </>
      ) : null}
      <div className="mt-2 flex flex-wrap gap-2">
        <Button onClick={() => (a.patch ? setPreview(true) : void accept())}>{a.patch ? 'Előnézet és elfogadás' : 'Tudomásul vettem'}</Button>
        {!compact ? <Button variant="secondary" onClick={() => setDefer(true)}>Halasztás</Button> : null}
        {!compact ? <Button variant="ghost" onClick={() => setDismiss(true)}>Elutasítás</Button> : <Button asChild variant="ghost"><Link to="/tovabbiak/iron-coach">Részletek</Link></Button>}
      </div>
      {error ? <FieldMessage tone="danger" role="alert">{error}</FieldMessage> : null}
      <Sheet open={preview} onOpenChange={setPreview} title="Előnézet" description="Elfogadás után új tervverzió készül; a korábbi edzések nem változnak. A számok tervmutatók, nem biológiai előrejelzések.">
        <div className="flex flex-col gap-3 text-sm">
          <p className="font-semibold">{a.titleHu}</p>
          <ul className="flex list-disc flex-col gap-1 pl-5">{diff.map((d) => <li key={d}>{d}</li>)}</ul>
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setPreview(false)}>Mégsem</Button><Button onClick={() => void accept()}>Elfogadás</Button></div>
        </div>
      </Sheet>
      <Sheet open={defer} onOpenChange={setDefer} title="Halasztás" description="A javaslat a választott nap után újra megjelenik.">
        <div className="grid grid-cols-3 gap-2">
          {[1, 3, 7].map((n) => <Button key={n} variant="secondary" onClick={() => void decideAdvice(store, a, 'deferred', { deferUntil: addDays(coach.today, n) }).then(() => setDefer(false))}>{n} nap</Button>)}
        </div>
      </Sheet>
      <Sheet open={dismiss} onOpenChange={setDismiss} title="Elutasítás" description="Új, releváns adat nélkül ez a javaslat nem jelenik meg újra. Az ok megadása nem kötelező.">
        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-sm font-semibold">Ok (opcionális)<Textarea value={reason} onChange={(e) => setReason(e.target.value)} /></label>
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setDismiss(false)}>Mégsem</Button><Button variant="danger" onClick={() => void decideAdvice(store, a, 'dismissed', { reason }).then(() => setDismiss(false))}>Elutasítás</Button></div>
        </div>
      </Sheet>
    </article>
  );
}

function History() {
  const coach = useCoach();
  const { store } = useData();
  if (!coach) return null;
  const rows = acceptedHistory(coach.decisions);
  const programs = coach.stats.plans.views.map((v) => v.program);
  const perf = (ref: string | null | undefined, at: string) => {
    if (!ref) return null;
    const sets = (coach.stats.ctx.history.get(ref) ?? []).filter((s) => s.setType === 'work' && s.status === 'done' && !s.failed && s.loadKg && s.reps);
    const best = (xs: typeof sets) => Math.max(0, ...xs.map((s) => e1rm(s.loadKg ?? 0, s.reps ?? 0) ?? 0));
    const day = at.slice(0, 10);
    const before = sets.filter((s) => s.date < day);
    const after = sets.filter((s) => s.date >= day);
    return { before: before.length ? best(before) : null, after: after.length ? best(after) : null, afterSessions: new Set(after.map((s) => s.sessionId)).size };
  };
  return (
    <Panel aria-labelledby="hist">
      <PanelHeader><PanelTitle id="hist">Elfogadott ajánlások</PanelTitle></PanelHeader>
      <PanelBody>
        {rows.length === 0 ? <p className="text-sm text-muted">Még nincs elfogadott ajánlás.</p> : (
          <ul className="flex flex-col divide-y divide-line">
            {rows.map((r) => {
              const src = (r.source_refs ?? {}) as { title?: string; exerciseRef?: string | null };
              const p = perf(src.exerciseRef, r.decided_at ?? '');
              return (
                <li key={r.id} className="flex flex-col gap-1 py-2 text-sm">
                  <p className="font-semibold">{src.title ?? r.category}</p>
                  <p className="text-muted">{(r.decided_at ?? '').slice(0, 10)} · {CATEGORY_HU[r.category as keyof typeof CATEGORY_HU] ?? r.category} · {r.rule_version}</p>
                  {p ? <p className="text-muted">Előtte/utána (becsült 1RM, legjobb): {p.before !== null ? formatKg(Math.round(p.before * 10) / 10) : '–'} → {p.after !== null ? `${formatKg(Math.round(p.after * 10) / 10)} (${p.afterSessions} edzés)` : 'még nincs adat'}. Összevetés, nem ok-okozati bizonyíték.</p> : null}
                  {canUndo(r, programs) ? <Button variant="secondary" className="self-start" onClick={() => void undoAdvice(store, r, programs, (x) => coach.stats.ctx.byId.get(x))}>Visszavonás</Button> : null}
                </li>
              );
            })}
          </ul>
        )}
      </PanelBody>
    </Panel>
  );
}

function DevLog() {
  const coach = useCoach();
  if (!coach) return null;
  const visible = new Set(coach.visible.map((a) => a.fingerprint));
  const byStatus = coach.decisions.reduce<Record<string, number>>((m, r) => ({ ...m, [r.status]: (m[r.status] ?? 0) + 1 }), {});
  return (
    <Panel aria-labelledby="devlog">
      <PanelHeader><PanelTitle id="devlog">Fejlesztői napló</PanelTitle></PanelHeader>
      <PanelBody className="flex flex-col gap-3 text-sm">
        <p className="text-muted">Szabályverzió: {COACH_RULE_VERSION}. Döntések: {Object.entries(byStatus).map(([k, v]) => `${k} ${v}`).join(', ') || 'nincs'}. Az elutasítások csak itt, belső naplóként látszanak.</p>
        <ul className="flex flex-col divide-y divide-line">
          {coach.all.map((a) => (
            <li key={a.fingerprint} className="py-1.5">
              <span className="font-mono text-xs">{a.rule}</span> · {CATEGORY_HU[a.category]} · {a.confidence} · {visible.has(a.fingerprint) ? 'látható' : 'döntés miatt rejtett'}
              <span className="block break-all text-xs text-muted">{a.fingerprint}{a.suppressed.length ? ` · háttérbe szorított: ${a.suppressed.length}` : ''}</span>
            </li>
          ))}
          {coach.all.length === 0 ? <li className="py-1.5 text-muted">Egy szabály sem adott javaslatot.</li> : null}
        </ul>
      </PanelBody>
    </Panel>
  );
}
