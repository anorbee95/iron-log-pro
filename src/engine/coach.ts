import type { SessionReviewsRow, ScheduledOccurrencesRow } from '@/data/schema/types.gen';
import { isCompatible, rankSubstitutions, type CatalogEntry } from '@/domain/exercise/catalog';
import type { CatalogExercise, Requirement } from '@/domain/exercise/taxonomy';
import { estimateDaySeconds } from '@/domain/program/estimate';
import type { PlanConfig, PlanExercise } from '@/domain/program/types';
import type { Dataset, StatSession } from '@/domain/stats/dataset';
import { groupOf, MUSCLE_GROUPS, type GroupKey, type MuscleRow } from '@/domain/stats/muscles';
import { formatDuration, formatKg, formatNumber } from '@/lib/format';
import type { MethodConfig } from './method';
import { doubleProgression, fatigueSignal, performanceTrend, type TrendResult } from './progression';
import type { Confidence, LoggedSet, Severity } from './types';
import { nearestAchievable } from './weights';

// Iron Coach rule engine (ILP-09-01, 09-03). Pure and deterministic, no network or AI. Produces
// advice with category, priority, confidence, sources and an optional PLAN PATCH that is applied only
// after the user approves it. Priority (TRAINING_ENGINE_SPEC §7): safety > recovery > data quality >
// progress > volume > schedule; a higher-priority advice suppresses conflicting lower ones and says so.

export const COACH_RULE_VERSION = '1.0.0';

export type Category = 'safety' | 'recovery' | 'data_quality' | 'progress' | 'volume' | 'schedule' | 'cycle';
export const CATEGORY_RANK: Record<Category, number> = { safety: 0, recovery: 1, data_quality: 2, progress: 3, volume: 4, schedule: 5, cycle: 6 };
export const CATEGORY_HU: Record<Category, string> = { safety: 'Biztonság', recovery: 'Regeneráció', data_quality: 'Adatminőség', progress: 'Progresszió', volume: 'Volumen', schedule: 'Ütemezés', cycle: 'Ciklus' };
export type Context = 'before' | 'after' | 'week' | 'cycle';

export type PlanPatch =
  | { kind: 'setWeight'; dayId: string; exerciseId: string; kg: number }
  | { kind: 'replaceExercise'; dayId: string; exerciseId: string; exerciseRef: string }
  | { kind: 'changeSets'; dayId: string; exerciseId: string; delta: number }
  | { kind: 'setRest'; dayId: string; exerciseId: string; seconds: number }
  | { kind: 'reorder'; dayId: string; order: string[] };

export interface Advice {
  fingerprint: string;
  rule: string;
  category: Category;
  context: Context;
  severity: Severity;
  confidence: Confidence;
  titleHu: string;
  reasonHu: string;
  /** Calculation lines shown under "Részletek". */
  details: string[];
  sourceIds: string[];
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  patch: PlanPatch | null;
  exerciseRef: string | null;
  ruleVersion: string;
  /** Lower-priority advice this one suppressed (explained in the details). */
  suppressed: string[];
}

export interface CoachInput {
  today: string;
  plan: { config: PlanConfig } | null;
  lookup: (ref: string) => CatalogEntry | undefined;
  entries: readonly CatalogEntry[];
  caps: ReadonlySet<Requirement>;
  achievableFor: (ref: string) => number[];
  history: ReadonlyMap<string, readonly LoggedSet[]>;
  ds: Dataset;
  method: MethodConfig;
  muscles: readonly MuscleRow[];
  reviews: readonly SessionReviewsRow[];
  occurrences: readonly ScheduledOccurrencesRow[];
  lastCompletedCycle: { id: string; endedOn: string } | null;
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
const mk = (a: Omit<Advice, 'ruleVersion' | 'suppressed' | 'details' | 'sourceIds' | 'before' | 'after' | 'patch' | 'exerciseRef'> & Partial<Advice>): Advice => ({
  details: [], sourceIds: [], before: null, after: null, patch: null, exerciseRef: null, suppressed: [], ruleVersion: COACH_RULE_VERSION, ...a,
});

/** Sessions of a plan day (matched by label), newest first. */
const daySessions = (ds: Dataset, label: string) => ds.sessions.filter((s) => !s.spontaneous && s.title === label).slice().reverse();

export function generateAdvice(input: CoachInput): Advice[] {
  const out: Advice[] = [];
  const cfg = input.plan?.config ?? null;
  const planEx: { dayId: string; dayLabel: string; ex: PlanExercise; entry: CatalogExercise | undefined }[] = (cfg?.days ?? []).flatMap((d) => d.exercises.map((ex) => ({ dayId: d.id, dayLabel: d.label, ex, entry: input.lookup(ex.exerciseRef) })));
  const latest = input.ds.sessions.at(-1) ?? null;

  // --- safety: no equipment recorded yet → one setup hint instead of flagging every exercise
  const noEquipment = input.caps.size === 0;
  if (noEquipment && planEx.length) {
    out.push(mk({
      fingerprint: 'safety.equipment_setup', rule: 'safety.equipment_setup', category: 'safety', context: 'before', severity: 'recommendation', confidence: 'high',
      titleHu: 'Még nincs megadva felszerelés',
      reasonHu: 'A Felszerelés oldalon add meg, mi áll rendelkezésedre. Addig a súly- és cserejavaslatok nem tudják ellenőrizni, mi rakható össze és mi végezhető.',
    }));
  }

  // --- safety: excluded / incompatible planned exercise → replacement (deterministic data: high confidence)
  for (const p of planEx) {
    const e = input.lookup(p.ex.exerciseRef);
    if (!e) continue;
    const excluded = !!e.pref?.excluded;
    const incompatible = !noEquipment && !isCompatible(e, input.caps);
    if (!excluded && !incompatible) continue;
    const alt = rankSubstitutions(e, input.entries, input.caps, 1)[0];
    out.push(mk({
      fingerprint: `safety.exclusion|${p.ex.id}|${e.id}|${excluded ? 'x' : 'i'}`, rule: 'safety.exclusion', category: 'safety', context: 'before', severity: 'warning', confidence: 'high',
      titleHu: `${e.nameHu}: ${excluded ? 'kizárt gyakorlat' : 'nincs hozzá felszerelés'} a tervben`,
      reasonHu: `A(z) „${p.dayLabel}” napon szereplő gyakorlat ${excluded ? 'a kizárt listádon van' : 'a jelenlegi felszereléseddel nem végezhető'}.${alt ? ` Javasolt csere: ${alt.entry.nameHu}.` : ' Megfelelő alternatíva nincs; vedd ki kézzel.'}`,
      details: alt ? alt.reasons : [], exerciseRef: e.id, before: { exercise: e.nameHu }, after: alt ? { exercise: alt.entry.nameHu } : null,
      patch: alt ? { kind: 'replaceExercise', dayId: p.dayId, exerciseId: p.ex.id, exerciseRef: alt.entry.id } : null,
    }));
  }

  // --- safety: free-text discomfort (never a diagnosis)
  const recentDiscomfort = input.reviews
    .filter((r) => r.deleted_at === null && r.discomfort_note?.trim())
    .map((r) => ({ r, s: input.ds.sessions.find((s) => s.id === r.session_id) }))
    .filter((x) => x.s && daysBetween(x.s.date, input.today) <= 14)
    .sort((a, b) => (b.s?.date ?? '').localeCompare(a.s?.date ?? ''))[0];
  if (recentDiscomfort?.s) {
    out.push(mk({
      fingerprint: `safety.discomfort|${recentDiscomfort.r.id}`, rule: 'safety.discomfort', category: 'safety', context: 'before', severity: 'warning', confidence: 'low',
      titleHu: 'Kényelmetlenséget jeleztél', sourceIds: [recentDiscomfort.s.id],
      reasonHu: `${recentDiscomfort.s.date}: „${recentDiscomfort.r.discomfort_note?.trim()}”. Ez nem diagnózis. Ha egy gyakorlat kellemetlen, válassz alternatívát a Csere gombbal, vagy hagyd ki; tartós vagy erősödő panasz esetén fordulj orvoshoz vagy gyógytornászhoz.`,
    }));
  }

  // --- safety: planned weight the equipment cannot make
  for (const p of planEx) {
    if (p.ex.plannedWeightKg === null || !p.entry || p.entry.loadMode !== 'external') continue;
    const ach = input.achievableFor(p.ex.exerciseRef);
    if (!ach.length || ach.some((w) => Math.abs(w - (p.ex.plannedWeightKg ?? 0)) < 0.001)) continue;
    const kg = nearestAchievable(ach, p.ex.plannedWeightKg, 'down') ?? nearestAchievable(ach, p.ex.plannedWeightKg, 'up');
    if (kg === null) continue;
    out.push(mk({
      fingerprint: `safety.equipment|${p.ex.id}|${p.ex.plannedWeightKg}`, rule: 'safety.equipment', category: 'safety', context: 'before', severity: 'recommendation', confidence: 'high',
      titleHu: `${p.entry.nameHu}: a tervezett súly nem rakható össze`, exerciseRef: p.ex.exerciseRef,
      reasonHu: `A(z) ${formatKg(p.ex.plannedWeightKg)} a felszereléseddel nem állítható be; a legközelebbi elérhető: ${formatKg(kg)}.`,
      before: { kg: p.ex.plannedWeightKg }, after: { kg }, patch: { kind: 'setWeight', dayId: p.dayId, exerciseId: p.ex.id, kg },
    }));
  }

  // --- recovery: one general fatigue signal
  const trends: { ref: string; trend: TrendResult }[] = [...new Set(planEx.map((p) => p.ex.exerciseRef))].map((ref) => ({ ref, trend: performanceTrend(input.history.get(ref) ?? [], input.method) }));
  const recentIds = new Set(input.ds.sessions.filter((s) => daysBetween(s.date, input.today) <= 14).map((s) => s.id));
  const fatigueRatings = input.reviews.filter((r) => recentIds.has(r.session_id)).map((r) => r.fatigue);
  const fatigue = fatigueSignal(trends.map((t) => t.trend), fatigueRatings);
  const fatigued = fatigue.level === 'possible';
  if (fatigued) {
    out.push(mk({
      fingerprint: `recovery.fatigue|${latest?.id ?? '-'}`, rule: 'recovery.fatigue', category: 'recovery', context: 'before', severity: 'recommendation', confidence: 'medium',
      titleHu: 'Fáradásjel: könnyített nap vagy deload megfontolandó', sourceIds: latest ? [latest.id] : [],
      reasonHu: `${fatigue.reasonHu} A következő edzés indításakor választható a „Könnyített nap”; a tervet ez a javaslat nem módosítja.`,
      details: trends.filter((t) => t.trend.status === 'declining').map((t) => `${input.lookup(t.ref)?.nameHu ?? t.ref}: ${t.trend.reasonHu}`),
    }));
  }

  // --- data quality: missing RIR / unmeasured rest in the last 14 days
  const recent = input.ds.sessions.filter((s) => daysBetween(s.date, input.today) <= 14);
  const work = recent.flatMap((s) => s.exercises.flatMap((e) => e.sets.filter((x) => x.setType === 'work' && x.done)));
  if (work.length >= 6) {
    const noRir = work.filter((x) => x.rir === null).length;
    if (noRir / work.length > 0.5) {
      out.push(mk({
        fingerprint: `data.rir|${recent.at(-1)?.id ?? '-'}`, rule: 'data.rir', category: 'data_quality', context: 'week', severity: 'info', confidence: 'high',
        titleHu: 'Sok sorozatnál hiányzik a RIR',
        reasonHu: `Az elmúlt 14 nap ${work.length} munkasorozatából ${noRir}-nál nincs RIR. Enélkül a súlyjavaslatok csak alacsony bizonyosságúak lehetnek.`,
      }));
    }
  }

  // --- progress: double progression per planned exercise (suppressed by safety on the same exercise or by fatigue)
  const blockedRefs = new Set(out.filter((a) => a.category === 'safety' && a.exerciseRef).map((a) => a.exerciseRef));
  for (const p of planEx) {
    if (!p.entry || (p.entry.loadMode !== 'external' && p.entry.loadMode !== 'bodyweight_added')) continue;
    const rec = doubleProgression({ exerciseRef: p.ex.exerciseRef, history: input.history.get(p.ex.exerciseRef) ?? [], prescribedSets: p.ex.workSets, repMax: p.ex.repMax, targetRir: p.ex.targetRir, incrementKg: input.method.incrementKg, achievable: input.achievableFor(p.ex.exerciseRef), method: input.method });
    if (rec.kind !== 'progression.increase' && rec.kind !== 'progression.reduce') continue;
    const kg = rec.after.loadKg;
    if (kg === null || kg === p.ex.plannedWeightKg) continue;
    const adv = mk({
      fingerprint: `${rec.fingerprint}|${p.ex.id}`, rule: rec.kind, category: 'progress', context: 'before', severity: rec.severity, confidence: rec.confidence,
      titleHu: `${p.entry.nameHu}: ${rec.kind === 'progression.increase' ? 'súlyemelés' : 'súlycsökkentés'} ${formatKg(kg)}-ra`, exerciseRef: p.ex.exerciseRef,
      reasonHu: rec.reasonHu, sourceIds: rec.sourceIds, before: { kg: p.ex.plannedWeightKg ?? rec.before.loadKg }, after: { kg },
      details: [`Előző munkasúly: ${rec.before.loadKg !== null ? formatKg(rec.before.loadKg) : '–'}`, `Javasolt: ${formatKg(kg)}${rec.after.deltaPct !== null ? ` (${rec.after.deltaPct > 0 ? '+' : ''}${formatNumber(rec.after.deltaPct, 1)} %)` : ''}`, ...(rec.after.largeJump ? ['A felszerelés miatt a lépés nagyobb a beállított súlylépcsőnél.'] : [])],
      patch: { kind: 'setWeight', dayId: p.dayId, exerciseId: p.ex.id, kg },
    });
    if (blockedRefs.has(p.ex.exerciseRef)) { out.find((a) => a.category === 'safety' && a.exerciseRef === p.ex.exerciseRef)?.suppressed.push(`${adv.titleHu} (biztonsági javaslat miatt háttérbe szorult)`); continue; }
    if (fatigued && rec.kind === 'progression.increase') { out.find((a) => a.rule === 'recovery.fatigue')?.suppressed.push(`${adv.titleHu} (fáradásjel miatt háttérbe szorult)`); continue; }
    out.push(adv);
  }
  // --- progress: stagnation → optional swap (never forced)
  for (const p of planEx) {
    const t = trends.find((x) => x.ref === p.ex.exerciseRef)?.trend;
    if (!p.entry || !t || t.status !== 'stable' || t.confidence === 'low' || blockedRefs.has(p.ex.exerciseRef)) continue;
    const alt = rankSubstitutions(p.entry, input.entries, input.caps, 1)[0];
    out.push(mk({
      fingerprint: `progress.stagnation|${p.ex.id}|${t.points.at(-1)?.sessionId ?? '-'}`, rule: 'progress.stagnation', category: 'progress', context: 'cycle', severity: 'info', confidence: t.confidence,
      titleHu: `${p.entry.nameHu}: stagnálás`, exerciseRef: p.ex.exerciseRef, sourceIds: t.points.map((x) => x.sessionId),
      reasonHu: `${t.reasonHu} Lehetőség: deload, ismétléstartomány-váltás vagy csere${alt ? ` (pl. ${alt.entry.nameHu})` : ''}. Nem kötelező.`,
      patch: alt ? { kind: 'replaceExercise', dayId: p.dayId, exerciseId: p.ex.id, exerciseRef: alt.entry.id } : null, after: alt ? { exercise: alt.entry.nameHu } : null, before: { exercise: p.entry.nameHu },
    }));
  }

  // --- volume vs own weekly targets (direct sets only)
  for (const m of input.muscles) {
    if (!m.target || m.status === 'within' || m.status === 'none') continue;
    const target = planEx.find((p) => p.entry && groupOf(p.entry.primaryMuscle) === m.key && (m.status === 'below' || p.ex.workSets > 1));
    if (!target) continue;
    const delta = m.status === 'below' ? 1 : -1;
    out.push(mk({
      fingerprint: `volume.${m.status}|${m.key}|${Math.round(m.directPerWeek)}|${target.ex.id}`, rule: `volume.${m.status}`, category: 'volume', context: 'week', severity: 'recommendation', confidence: m.frequencyPerWeek > 0 ? 'medium' : 'low',
      titleHu: `${m.label}: heti sorozatszám a cél ${m.status === 'below' ? 'alatt' : 'felett'}`,
      reasonHu: `Átlagosan heti ${formatNumber(m.directPerWeek, 1)} közvetlen sorozat, a saját célod ${m.target.min ?? '–'}–${m.target.max ?? '–'}. Javaslat: ${target.entry?.nameHu ?? ''} ${delta > 0 ? '+1' : '−1'} sorozat.`,
      before: { sets: target.ex.workSets }, after: { sets: target.ex.workSets + delta }, patch: { kind: 'changeSets', dayId: target.dayId, exerciseId: target.ex.id, delta },
    }));
  }

  // --- schedule: time limit exceeded (only after it happened), skipped exercises, rest deviation, order trend
  for (const d of cfg?.days ?? []) {
    const ss = daySessions(input.ds, d.label);
    const last3 = ss.slice(0, 3);
    if (d.timeLimitMinutes && last3.length >= 2) {
      const over = last3.filter((s) => s.durationSeconds !== null && s.durationSeconds > (d.timeLimitMinutes ?? 0) * 60);
      const cut = [...d.exercises].reverse().find((e) => e.workSets > 2);
      if (over.length >= 2 && cut) {
        out.push(mk({
          fingerprint: `schedule.time|${d.id}|${over[0]?.id}`, rule: 'schedule.time', category: 'schedule', context: 'week', severity: 'recommendation', confidence: 'medium',
          titleHu: `${d.label}: az időkeret többször túllépve`, sourceIds: over.map((s) => s.id),
          reasonHu: `Az utolsó ${last3.length} edzésből ${over.length} hosszabb volt ${d.timeLimitMinutes} percnél. Javaslat: ${input.lookup(cut.exerciseRef)?.nameHu ?? ''} −1 sorozat.`,
          details: [`Becsült időtartam most: ${formatDuration(estimateDaySeconds(d))}`], before: { sets: cut.workSets }, after: { sets: cut.workSets - 1 },
          patch: { kind: 'changeSets', dayId: d.id, exerciseId: cut.id, delta: -1 },
        }));
      }
    }
    if (last3.length >= 3) {
      for (const pe of d.exercises) {
        const skipped = last3.filter((s) => !s.exercises.some((e) => e.exerciseRef === pe.exerciseRef && e.sets.some((x) => x.done && x.setType === 'work')));
        const entry = input.lookup(pe.exerciseRef);
        if (skipped.length < 2 || !entry) continue;
        const alt = rankSubstitutions(entry, input.entries, input.caps, 1)[0];
        out.push(mk({
          fingerprint: `schedule.skipped|${pe.id}|${skipped[0]?.id}`, rule: 'schedule.skipped', category: 'schedule', context: 'week', severity: 'info', confidence: 'medium',
          titleHu: `${entry.nameHu}: gyakran kimarad`, sourceIds: skipped.map((s) => s.id), exerciseRef: pe.exerciseRef,
          reasonHu: `Az utolsó 3 „${d.label}” edzésből ${skipped.length}-ből kimaradt.${alt ? ` Ha nem szereted, cserélhető: ${alt.entry.nameHu}.` : ''}`,
          patch: alt ? { kind: 'replaceExercise', dayId: d.id, exerciseId: pe.id, exerciseRef: alt.entry.id } : null, after: alt ? { exercise: alt.entry.nameHu } : null,
        }));
      }
      const order = consistentOrder(last3, d.exercises.map((e) => e.exerciseRef));
      if (order) {
        out.push(mk({
          fingerprint: `schedule.order|${d.id}|${order.join(',')}`, rule: 'schedule.order', category: 'schedule', context: 'week', severity: 'info', confidence: 'medium',
          titleHu: `${d.label}: rendszeresen más sorrendben edzel`, sourceIds: last3.map((s) => s.id),
          reasonHu: `Az utolsó 3 edzésen ugyanaz a sorrend: ${order.map((r) => input.lookup(r)?.nameHu ?? r).join(' → ')}. A terv igazítható ehhez.`,
          patch: { kind: 'reorder', dayId: d.id, order: order.map((r) => d.exercises.find((e) => e.exerciseRef === r)?.id ?? '') },
        }));
      }
    }
    for (const pe of d.exercises) {
      const rests = ss.slice(0, 6).flatMap((s) => s.exercises.filter((e) => e.exerciseRef === pe.exerciseRef).flatMap((e) => e.sets.filter((x) => x.setType === 'work' && x.restSeconds !== null).map((x) => x.restSeconds as number)));
      if (rests.length < 6 || !pe.restSeconds) continue;
      const avg = rests.reduce((a, b) => a + b, 0) / rests.length;
      if (Math.abs(avg - pe.restSeconds) / pe.restSeconds <= 0.3) continue;
      const seconds = Math.min(900, Math.max(30, Math.round(avg / 15) * 15));
      out.push(mk({
        fingerprint: `schedule.rest|${pe.id}|${seconds}`, rule: 'schedule.rest', category: 'schedule', context: 'week', severity: 'info', confidence: rests.length >= 10 ? 'high' : 'medium',
        titleHu: `${input.lookup(pe.exerciseRef)?.nameHu ?? pe.exerciseRef}: a mért pihenő eltér a tervtől`, exerciseRef: pe.exerciseRef,
        reasonHu: `${rests.length} mért pihenő átlaga ${formatDuration(Math.round(avg))}, a terv ${formatDuration(pe.restSeconds)}. A terv igazítható ${formatDuration(seconds)}-ra.`,
        before: { seconds: pe.restSeconds }, after: { seconds }, patch: { kind: 'setRest', dayId: d.id, exerciseId: pe.id, seconds },
      }));
    }
  }

  // --- cycle: goal review only at cycle end
  if (input.lastCompletedCycle && daysBetween(input.lastCompletedCycle.endedOn, input.today) <= 14) {
    out.push(mk({
      fingerprint: `cycle.review|${input.lastCompletedCycle.id}`, rule: 'cycle.review', category: 'cycle', context: 'cycle', severity: 'info', confidence: 'medium',
      titleHu: 'Lezárult egy mezociklus: elérhető az értékelés', reasonHu: 'A ciklus végi értékelés gyakorlatonként mutatja a fejlődést és a javasolt kezdősúlyt. Célértékelés csak a ciklus végén készül.',
    }));
  }

  return out.sort((a, b) => CATEGORY_RANK[a.category] - CATEGORY_RANK[b.category] || sevRank(b.severity) - sevRank(a.severity) || confRank(b.confidence) - confRank(a.confidence) || a.fingerprint.localeCompare(b.fingerprint));
}

const sevRank = (s: Severity) => (s === 'warning' ? 2 : s === 'recommendation' ? 1 : 0);
const confRank = (c: Confidence) => (c === 'high' ? 2 : c === 'medium' ? 1 : 0);

/** The same performed order in all given sessions that differs from the plan; null otherwise. */
export function consistentOrder(sessions: readonly StatSession[], planned: readonly string[]): string[] | null {
  if (sessions.length < 3) return null;
  const seqs = sessions.map((s) => s.exercises.map((e) => e.exerciseRef).filter((r) => planned.includes(r)));
  const first = seqs[0];
  if (!first || first.length !== planned.length) return null;
  if (!seqs.every((q) => q.join('|') === first.join('|'))) return null;
  return first.join('|') === planned.join('|') ? null : first;
}

// ---------------------------------------------------------------- patches and simulator (ILP-09-04)

export function applyPatch(cfg: PlanConfig, p: PlanPatch): PlanConfig {
  return {
    ...cfg,
    days: cfg.days.map((d) => {
      if (d.id !== p.dayId) return d;
      if (p.kind === 'reorder') {
        const byId = new Map(d.exercises.map((e) => [e.id, e]));
        const ordered = p.order.map((id) => byId.get(id)).filter((e): e is PlanExercise => !!e);
        return { ...d, exercises: [...ordered, ...d.exercises.filter((e) => !p.order.includes(e.id))] };
      }
      return {
        ...d,
        exercises: d.exercises.map((e) => {
          if (e.id !== p.exerciseId) return e;
          switch (p.kind) {
            case 'setWeight': return { ...e, plannedWeightKg: p.kg, setOverrides: e.setOverrides.map((o) => { const { plannedWeightKg: _w, ...rest } = o; void _w; return rest; }) };
            case 'replaceExercise': return { ...e, exerciseRef: p.exerciseRef, plannedWeightKg: null, setOverrides: [] };
            case 'changeSets': return { ...e, workSets: Math.max(1, Math.min(20, e.workSets + p.delta)) };
            case 'setRest': return { ...e, restSeconds: p.seconds };
          }
        }),
      };
    }),
  };
}

export interface PlanSimulation {
  minutesByDay: { label: string; minutes: number }[];
  setsByGroup: Partial<Record<GroupKey, number>>;
  daysByGroup: Partial<Record<GroupKey, number>>;
  avgTargetRir: number | null;
}

/** Plan metrics only — not a prediction of any biological outcome. */
export function simulatePlan(cfg: PlanConfig, lookup: (ref: string) => CatalogExercise | undefined): PlanSimulation {
  const sets: Partial<Record<GroupKey, number>> = {};
  const days: Partial<Record<GroupKey, number>> = {};
  const rirs: number[] = [];
  for (const d of cfg.days) {
    const hit = new Set<GroupKey>();
    for (const e of d.exercises) {
      const entry = lookup(e.exerciseRef);
      if (entry) { const g = groupOf(entry.primaryMuscle); sets[g] = (sets[g] ?? 0) + e.workSets; hit.add(g); }
      if (e.targetRir) rirs.push(e.targetRir === '5+' ? 5 : Number(e.targetRir));
    }
    for (const g of hit) days[g] = (days[g] ?? 0) + 1;
  }
  return { minutesByDay: cfg.days.map((d) => ({ label: d.label, minutes: Math.round(estimateDaySeconds(d) / 60) })), setsByGroup: sets, daysByGroup: days, avgTargetRir: rirs.length ? Math.round((rirs.reduce((a, b) => a + b, 0) / rirs.length) * 10) / 10 : null };
}

export function simulationDiff(before: PlanSimulation, after: PlanSimulation): string[] {
  const lines: string[] = [];
  before.minutesByDay.forEach((d, i) => { const a = after.minutesByDay[i]; if (a && a.minutes !== d.minutes) lines.push(`${d.label}: kb. ${d.minutes} → ${a.minutes} perc (becslés)`); });
  for (const g of MUSCLE_GROUPS) {
    const x = before.setsByGroup[g.key] ?? 0; const y = after.setsByGroup[g.key] ?? 0;
    if (x !== y) lines.push(`${g.label}: heti ${x} → ${y} közvetlen sorozat`);
    const fx = before.daysByGroup[g.key] ?? 0; const fy = after.daysByGroup[g.key] ?? 0;
    if (fx !== fy) lines.push(`${g.label}: heti ${fx} → ${fy} edzésnap`);
  }
  if (before.avgTargetRir !== after.avgTargetRir) lines.push(`Átlagos cél-RIR: ${before.avgTargetRir ?? '–'} → ${after.avgTargetRir ?? '–'}`);
  return lines.length ? lines : ['A tervezett volumen, gyakoriság és időtartam nem változik.'];
}

// ---------------------------------------------------------------- during the workout (ILP-09-03)

/**
 * Next-set hint from the previous set's deviation: RIR ≥ 2 below target or a failed set → about 5 % less;
 * RIR ≥ 3 above target → one increment more. Always an achievable load; applied only on tap.
 */
export function nextSetHint(prev: { loadKg: number | null; rir: number | null; failed: boolean }, targetRir: number | null, achievable: readonly number[], incrementKg: number): { kg: number; reasonHu: string } | null {
  if (prev.loadKg === null || prev.loadKg <= 0) return null;
  if (prev.failed || (targetRir !== null && prev.rir !== null && prev.rir <= targetRir - 2)) {
    const kg = nearestAchievable(achievable, prev.loadKg * 0.95, 'down');
    return kg !== null && kg < prev.loadKg ? { kg, reasonHu: prev.failed ? 'Az előző sorozat bukással ért véget.' : `Az előző RIR (${prev.rir}) jóval a cél (${targetRir}) alatt volt.` } : null;
  }
  if (targetRir !== null && prev.rir !== null && prev.rir >= targetRir + 3) {
    const kg = nearestAchievable(achievable, prev.loadKg + incrementKg, 'up');
    return kg !== null && kg > prev.loadKg ? { kg, reasonHu: `Az előző RIR (${prev.rir}) jóval a cél (${targetRir}) felett volt.` } : null;
  }
  return null;
}
