import { ArrowDown, ArrowUp, Eye, EyeOff, Trophy } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { useCoach } from '@/app/data/useCoach';
import { useCycles } from '@/app/data/useCycles';
import { usePrefRow } from '@/app/data/usePrefRow';
import { useStats } from '@/app/data/useStats';
import { useTable } from '@/app/data/useTable';
import { usePlannedStart } from '@/app/data/useWorkout';
import { usePlans } from '@/app/data/usePlans';
import { usePreferences } from '@/app/PreferencesProvider';
import { goalProgress, parseMilestones, weightSeries } from '@/domain/body/body';
import { HOME_CARDS, moveCard, resolveHidden, resolveOrder, type CardKey } from '@/domain/home/cards';
import { recoveryState } from '@/domain/lifestyle/lifestyle';
import { estimateDaySeconds } from '@/domain/program/estimate';
import { monthCalendar, periodMetrics, periodOf, type DayStatus } from '@/domain/stats/metrics';
import { RECORD_LABELS } from '@/domain/stats/records';
import { cn } from '@/lib/cn';
import { formatDuration, formatKg, formatLongDay, formatNumber, toLocalDate, weekOf } from '@/lib/format';
import { Button } from '@/ui/components/button';
import { EmptyState } from '@/ui/components/empty-state';
import { Page } from '@/ui/components/page';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/ui/components/panel';
import { QuickLogActions } from '@/features/quicklog/QuickLog';

interface HomePageProps {
  /** Injected clock for deterministic tests. */
  now?: () => Date;
}

const WIDE: CardKey[] = ['next', 'quicklog'];

export function HomePage({ now = () => new Date() }: HomePageProps) {
  const today = now();
  const { row, save, loaded } = usePrefRow();
  const { preferences, update } = usePreferences();
  const [editing, setEditing] = useState(false);
  const order = resolveOrder(row?.dashboard_order);
  const hidden = resolveHidden(row?.hidden_cards);
  const plans = usePlans(now);
  const shown = order.filter((k) => !hidden.includes(k));
  const showGuide = !preferences.onboardingDone && plans !== undefined && !plans?.active;

  const move = (k: CardKey, dir: -1 | 1) => void save((cur) => ({ dashboard_order: moveCard(resolveOrder(cur?.dashboard_order), k, dir) as never }));
  const toggle = (k: CardKey) => void save((cur) => { const h = resolveHidden(cur?.hidden_cards); return { hidden_cards: (h.includes(k) ? h.filter((x) => x !== k) : [...h, k]) as never }; });

  return (
    <Page title={formatLongDay(today)} actions={loaded ? <Button variant="ghost" aria-pressed={editing} onClick={() => setEditing(!editing)}>{editing ? 'Kész' : 'Kártyák'}</Button> : null}>
      {showGuide ? <FirstSteps onSkip={() => update({ onboardingDone: true })} /> : null}
      {editing ? (
        <Panel aria-labelledby="cards-edit">
          <PanelHeader><PanelTitle id="cards-edit">Kártyák sorrendje és láthatósága</PanelTitle></PanelHeader>
          <PanelBody>
            <ol className="flex flex-col divide-y divide-line">
              {order.map((k, i) => (
                <li key={k} className="flex items-center gap-1 py-1">
                  <span className={cn('min-w-0 flex-1 text-[15px]', hidden.includes(k) && 'text-muted line-through')}>{HOME_CARDS[k]}{k === 'next' ? ' (mindig első)' : ''}</span>
                  {k !== 'next' ? (
                    <>
                      <Button variant="ghost" size="icon" aria-label={`${HOME_CARDS[k]} feljebb`} disabled={i <= 1} onClick={() => move(k, -1)}><ArrowUp aria-hidden /></Button>
                      <Button variant="ghost" size="icon" aria-label={`${HOME_CARDS[k]} lejjebb`} disabled={i === order.length - 1} onClick={() => move(k, 1)}><ArrowDown aria-hidden /></Button>
                      <Button variant="ghost" size="icon" aria-pressed={!hidden.includes(k)} aria-label={`${HOME_CARDS[k]} ${hidden.includes(k) ? 'megjelenítése' : 'elrejtése'}`} onClick={() => toggle(k)}>{hidden.includes(k) ? <EyeOff aria-hidden /> : <Eye aria-hidden />}</Button>
                    </>
                  ) : null}
                </li>
              ))}
            </ol>
            <p className="mt-2 text-xs text-muted">A sorrend az összes eszközödön ugyanaz (szinkronizált beállítás).</p>
          </PanelBody>
        </Panel>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-3">
        {shown.map((k) => <Card key={k} k={k} now={now} />)}
      </div>
    </Page>
  );
}

function FirstSteps({ onSkip }: { onSkip: () => void }) {
  return (
    <Panel aria-labelledby="first-steps">
      <PanelHeader><PanelTitle id="first-steps">Első lépések</PanelTitle></PanelHeader>
      <PanelBody className="flex flex-col gap-3 text-[15px]">
        <ol className="flex list-decimal flex-col gap-1 pl-5">
          <li><Link className="inline-flex min-h-11 items-center font-semibold underline underline-offset-2" to="/tovabbiak/felszereles">Felszerelés megadása</Link> – így csak összerakható súlyt kapsz javaslatként.</li>
          <li><Link className="inline-flex min-h-11 items-center font-semibold underline underline-offset-2" to="/edzesterv/profil">Profil és célok</Link> – opcionális.</li>
          <li><Link className="inline-flex min-h-11 items-center font-semibold underline underline-offset-2" to="/edzesterv">Edzésterv sablonból vagy generálással</Link>, majd aktiválás.</li>
        </ol>
        <Button variant="ghost" className="self-start" onClick={onSkip}>Kihagyás</Button>
      </PanelBody>
    </Panel>
  );
}

function Shell({ id, title, wide, children }: { id: string; title: string; wide?: boolean; children: ReactNode }) {
  return (
    <Panel className={wide ? 'lg:col-span-2' : undefined} aria-labelledby={`card-${id}`}>
      <PanelHeader><PanelTitle id={`card-${id}`}>{title}</PanelTitle></PanelHeader>
      <PanelBody>{children}</PanelBody>
    </Panel>
  );
}

function Card({ k, now }: { k: CardKey; now: () => Date }) {
  const wide = WIDE.includes(k);
  switch (k) {
    case 'next': return <Shell id={k} title={HOME_CARDS[k]} wide={wide}><NextWorkout now={now} /></Shell>;
    case 'quicklog': return <Shell id={k} title={HOME_CARDS[k]} wide={wide}><QuickLogActions /></Shell>;
    case 'week': return <Shell id={k} title={HOME_CARDS[k]}><WeekCard now={now} /></Shell>;
    case 'cycle': return <Shell id={k} title={HOME_CARDS[k]}><CycleCard /></Shell>;
    case 'stats': return <Shell id={k} title={HOME_CARDS[k]}><StatsCard now={now} /></Shell>;
    case 'recovery': return <Shell id={k} title={HOME_CARDS[k]}><RecoveryCard /></Shell>;
    case 'coach': return <Shell id={k} title={HOME_CARDS[k]}><CoachCard /></Shell>;
    case 'weight': return <Shell id={k} title={HOME_CARDS[k]}><WeightCard /></Shell>;
    case 'milestones': return <Shell id={k} title={HOME_CARDS[k]}><MilestonesCard now={now} /></Shell>;
  }
}

function NextWorkout({ now }: { now: () => Date }) {
  const plans = usePlans(now);
  const planned = usePlannedStart();
  const navigate = useNavigate();
  if (planned?.draft) {
    return (
      <div className="flex flex-col gap-3">
        <div><p className="type-display text-[2.75rem]">{planned.draft.title}</p><p className="text-sm text-muted">Folyamatban lévő edzés ezen az eszközön.</p></div>
        <Button asChild size="lg" className="self-start"><Link to="/edzes">Edzés folytatása</Link></Button>
      </div>
    );
  }
  if (plans?.active && plans.next) {
    return (
      <div className="flex flex-col gap-3">
        <div>
          <p className="type-display text-[2.75rem]">{plans.next.day.label}</p>
          <p className="text-sm text-muted">{plans.active.program.name} · {plans.next.day.exercises.length} gyakorlat · kb. {Math.round(estimateDaySeconds(plans.next.day) / 60)} perc (becslés){plans.next.date ? ` · ${plans.next.date}` : ''}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="lg" disabled={!planned} onClick={() => void planned?.start().then((d) => { if (d) void navigate('/edzes'); })}>Edzés indítása</Button>
          <Button asChild size="lg" variant="secondary"><Link to="/edzes">Előnézet</Link></Button>
        </div>
      </div>
    );
  }
  return (
    <EmptyState title="Nincs aktív edzésterv" action={<Button asChild size="lg"><Link to="/edzesterv">Edzésterv megnyitása</Link></Button>}>
      Ha lesz aktív terved, itt jelenik meg a következő edzésnap, egy gombbal indítható.
    </EmptyState>
  );
}

const DOT: Record<DayStatus, string> = { completed: 'bg-accent', partial: 'border-2 border-accent-ink', spontaneous: 'bg-[var(--series-1)]', skipped: 'border-2 border-dashed border-muted', planned: 'border border-line-strong', none: '' };
const DOT_HU: Record<DayStatus, string> = { completed: 'teljesített', partial: 'részleges', spontaneous: 'spontán', skipped: 'kihagyott', planned: 'tervezett', none: '' };

function WeekCard({ now }: { now: () => Date }) {
  const stats = useStats();
  const todayLocal = toLocalDate(now());
  const week = weekOf(todayLocal);
  if (!stats) return null;
  const cal = monthCalendar(stats.ds, week[0]?.date ?? todayLocal, todayLocal, stats.plannedWeekdays);
  const count = stats.ds.sessions.filter((s) => s.date >= (week[0]?.date ?? '') && s.date <= (week[6]?.date ?? '')).length;
  return (
    <>
      <ol className="grid grid-cols-7 gap-1.5">
        {week.map((d) => {
          const st = (cal.find((c) => c.date === d.date)?.statuses ?? ['none']).filter((x) => x !== 'none');
          const isToday = d.date === todayLocal;
          return (
            <li key={d.date} aria-current={isToday ? 'date' : undefined} aria-label={`${d.weekday} ${d.dayOfMonth}${st.length ? `: ${st.map((x) => DOT_HU[x]).join(', ')}` : ''}`}
              className={cn('flex flex-col items-center gap-1 rounded-[var(--radius-control)] border py-2', isToday ? 'border-accent-ink text-text' : 'border-line text-muted')}>
              <span className="text-[11px] font-medium">{d.weekday}</span>
              <span className="type-display text-2xl">{d.dayOfMonth}</span>
              <span className="flex h-2 gap-0.5">{st.map((x, i) => <span key={i} aria-hidden className={cn('size-2 rounded-full', DOT[x])} />)}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-sm text-muted">{count === 0 ? 'Ezen a héten még nincs rögzített edzés.' : `Ezen a héten ${count} rögzített edzés.`}</p>
    </>
  );
}

function CycleCard() {
  const cycles = useCycles();
  if (!cycles) return null;
  return (
    <div className="flex flex-col gap-2 text-[15px] text-muted">
      {cycles.running && cycles.progress ? (
        <p><span className="type-display text-3xl text-text">{cycles.progress.currentWeek}. hét</span> / {cycles.running.length_weeks}{cycles.running.status === 'paused' ? ' (szünetel)' : ''} · {cycles.progress.resolvedPct} % lezárva</p>
      ) : <p>Nincs futó ciklus.</p>}
      <Button asChild variant="secondary" className="self-start"><Link to="/edzesterv/ciklusok">Ciklusok</Link></Button>
    </div>
  );
}

function StatsCard({ now }: { now: () => Date }) {
  const stats = useStats();
  if (!stats) return null;
  const today = toLocalDate(now());
  const m = periodMetrics(stats.ds, periodOf('week', today), today);
  const items: [string, string][] = [
    ['Edzés', `${m.plannedWorkouts + m.spontaneousWorkouts}`], ['Munkasorozat', `${m.workSets}`], ['Volumen', formatKg(m.volumeKg)], ['Edzésidő', formatDuration(m.durationSeconds)],
  ];
  return (
    <>
      <dl className="grid grid-cols-2 gap-3">
        {items.map(([l, v]) => <div key={l}><dt className="text-xs font-semibold text-muted">{l}</dt><dd className="type-display text-2xl tabular-nums">{v}</dd></div>)}
      </dl>
      <Link to="/fejlodes" className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold underline-offset-2 hover:underline">Részletes statisztika</Link>
    </>
  );
}

function RecoveryCard() {
  const reviews = useTable('session_reviews');
  const sessions = useTable('sessions');
  if (!reviews || !sessions) return null;
  const withDate = reviews.map((r) => ({ r, s: sessions.find((s) => s.id === r.session_id) })).filter((x) => x.s).sort((a, b) => (b.s?.started_at ?? '').localeCompare(a.s?.started_at ?? ''));
  const last = withDate[0];
  if (!last) return <p className="text-[15px] text-muted">Még nincs állapotfelmérés. Az edzés indításakor opcionálisan kitölthető.</p>;
  const st = recoveryState({ energy: last.r.energy, sleepQuality: last.r.sleep_quality, fatigue: last.r.fatigue, soreness: last.r.soreness, stress: last.r.stress, wellbeing: last.r.wellbeing, mood: last.r.mood, sleepHours: last.r.sleep_hours });
  return (
    <div className="flex flex-col gap-1 text-[15px]">
      <p className="text-muted">Legutóbb: {last.s?.local_date}</p>
      <p>{st.textHu}</p>
    </div>
  );
}

function CoachCard() {
  const coach = useCoach();
  if (!coach) return null;
  if (!coach.enabled) return <p className="text-[15px] text-muted">Az Iron Coach ki van kapcsolva.</p>;
  const top = coach.visible.slice(0, 3);
  if (!top.length) return <p className="text-[15px] text-muted">Most nincs új javaslat. Ajánlás csak rögzített edzésadatok alapján készül.</p>;
  return (
    <div className="flex flex-col gap-2 text-[15px]">
      <ul className="flex flex-col gap-1">{top.map((a) => <li key={a.fingerprint} className="font-semibold">{a.titleHu}</li>)}</ul>
      {coach.visible.length > 3 ? <p className="text-sm text-muted">és még {coach.visible.length - 3} javaslat</p> : null}
      <Button asChild variant="secondary" className="self-start"><Link to="/tovabbiak/iron-coach">Ajánlások megnyitása</Link></Button>
    </div>
  );
}

function WeightCard() {
  const weights = useTable('weight_entries');
  if (!weights) return null;
  const s = weightSeries(weights);
  const last = s.at(-1);
  if (!last) return <p className="text-[15px] text-muted">Még nincs rögzített mérés.</p>;
  return (
    <div className="flex flex-col gap-1 text-[15px]">
      <p><span className="type-display text-3xl">{formatKg(last.kg)}</span> <span className="text-muted">({last.date})</span></p>
      <p className="text-sm text-muted">{last.avg7 !== null ? `7 napos átlag: ${formatKg(last.avg7)} (${last.avgCount} mérés)` : '7 napos átlag: kevés mérés (legalább 3 kell).'}</p>
      <Link to="/fejlodes/test" className="inline-flex min-h-11 items-center text-sm font-semibold underline-offset-2 hover:underline">Testsúly és célok</Link>
    </div>
  );
}

function MilestonesCard({ now }: { now: () => Date }) {
  const stats = useStats();
  const profiles = useTable('profiles');
  const macros = useTable('macrocycles');
  if (!stats || !profiles || !macros) return null;
  const today = toLocalDate(now());
  const profile = profiles.find((p) => p.deleted_at === null);
  const g = goalProgress(weightSeries(stats.ds.weights), profile?.target_weight_kg ?? null, parseMilestones(profile?.weight_milestones));
  const nextWeight = g.reached.find((m) => !m.reached);
  const nextMacro = macros.flatMap((m) => (Array.isArray(m.milestones) ? (m.milestones as { label?: string; date?: string; done?: boolean }[]) : []).filter((x) => !x.done && x.date && x.date >= today).map((x) => ({ ...x, macro: m.label }))).sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''))[0];
  const records = stats.events.filter((e) => e.scope === 'all').slice(-3).reverse();
  if (!nextWeight && !nextMacro && !records.length) return <p className="text-[15px] text-muted">Még nincs mérföldkő vagy rekord. Mérföldkövet a Test és a Ciklusok oldalon adhatsz meg.</p>;
  return (
    <ul className="flex flex-col gap-2 text-[15px]">
      {nextWeight ? <li>Következő testsúly-mérföldkő: <span className="font-semibold">{nextWeight.label}</span> ({formatNumber(nextWeight.kg)} kg)</li> : null}
      {nextMacro ? <li>{nextMacro.macro}: <span className="font-semibold">{nextMacro.label}</span> ({nextMacro.date})</li> : null}
      {records.map((r) => (
        <li key={`${r.sessionId}-${r.exerciseRef}-${r.type}-${r.loadKg}`} className="flex items-start gap-2">
          <Trophy aria-hidden className="mt-0.5 size-4 shrink-0 text-accent-ink" />
          <span>{r.nameHu}: {RECORD_LABELS[r.type].toLowerCase()} {formatNumber(r.value)} <span className="text-muted">({r.date})</span></span>
        </li>
      ))}
    </ul>
  );
}
