import type { Rir } from '@/domain/program/types';
import { formatKg } from '@/lib/format';
import type { MethodConfig } from './method';
import { RULE_VERSION } from './method';
import { bestSet, comparableLoad, e1rm } from './strength';
import { fingerprint, rirValue, type Confidence, type LoggedSet, type Recommendation } from './types';
import { nearestAchievable, proposeIncrease } from './weights';

export interface ProgressionInput {
  exerciseRef: string;
  /** All logged sets for this exercise id (variants are other ids, so never mixed in). */
  history: readonly LoggedSet[];
  /** Planned work sets per session (prescription). */
  prescribedSets: number;
  repMax: number;
  targetRir: Rir | null;
  incrementKg: number;
  /** Loads the owner's equipment can actually produce for this exercise. */
  achievable: readonly number[];
  method: Pick<MethodConfig, 'trendMinSessions' | 'preliminaryMinSessions' | 'reductionPct'>;
}

export type ProgressionKind = 'increase' | 'hold' | 'review' | 'reduce' | 'insufficient_data';
export type ProgressionRec = Recommendation<{ loadKg: number | null }, { loadKg: number | null; deltaKg: number | null; deltaPct: number | null; largeJump: boolean }>;

/** Sessions with work sets for this exercise, newest first, deload sessions excluded. */
export function comparableSessions(history: readonly LoggedSet[]): { sessionId: string; date: string; sets: LoggedSet[] }[] {
  const by = new Map<string, LoggedSet[]>();
  for (const s of history) {
    if (s.setType !== 'work' || s.deload) continue;
    by.set(s.sessionId, [...(by.get(s.sessionId) ?? []), s]);
  }
  return [...by.entries()].map(([sessionId, sets]) => ({ sessionId, date: sets[0]?.date ?? '', sets })).sort((a, b) => b.date.localeCompare(a.date) || b.sessionId.localeCompare(a.sessionId));
}

/** A session meets the prescription: every prescribed work set done at the top of the range with RIR ≥ target. */
function sessionVerdict(sets: LoggedSet[], prescribed: number, repMax: number, targetRir: Rir | null): 'met' | 'missed' | 'unknown_rir' | 'failed' {
  const done = sets.filter((s) => s.status === 'done');
  if (done.some((s) => s.failed)) return 'failed';
  if (done.length < prescribed || done.some((s) => (s.reps ?? 0) < repMax)) return 'missed';
  if (targetRir === null) return 'met';
  if (done.some((s) => s.rir === null)) return 'unknown_rir';
  const target = rirValue(targetRir) ?? 0;
  return done.every((s) => (rirValue(s.rir) ?? -1) >= target) ? 'met' : 'missed';
}

/**
 * RIR-based double progression (ILP-05-04, spec §2). Deterministic; never applies anything.
 * - all prescribed sets at the top of the range with known RIR ≥ target → next ACHIEVABLE load;
 * - unknown RIR → hold with low confidence (no false certainty);
 * - failed set → review; one bad session → hold; a persistent miss → reduction proposal.
 */
export function doubleProgression(i: ProgressionInput): ProgressionRec {
  const sessions = comparableSessions(i.history);
  const last = sessions[0];
  const currentLoad = last ? comparableLoad(bestSet(last.sets) ?? last.sets[0] ?? { loadKg: null, addedKg: null, assistKg: null }) : null;
  const make = (kind: ProgressionKind, confidence: Confidence, reasonHu: string, after: ProgressionRec['after'] = { loadKg: currentLoad, deltaKg: null, deltaPct: null, largeJump: false }, sourceIds = last ? [last.sessionId] : []): ProgressionRec => ({
    kind: `progression.${kind}`, severity: kind === 'increase' && after.largeJump ? 'warning' : kind === 'hold' || kind === 'insufficient_data' ? 'info' : 'recommendation',
    confidence, sourceIds, reasonHu, before: { loadKg: currentLoad }, after, ruleVersion: RULE_VERSION,
    fingerprint: fingerprint('progression', i.exerciseRef, kind, last?.sessionId ?? null), requiresApproval: true,
  });

  if (!last || currentLoad === null) return make('insufficient_data', 'low', 'Még nincs rögzített munkasorozat ehhez a gyakorlathoz, ezért nincs javaslat.');
  const verdict = sessionVerdict(last.sets, i.prescribedSets, i.repMax, i.targetRir);
  if (verdict === 'failed') return make('review', 'medium', 'Az utolsó edzésen bukott sorozat volt. Érdemes átnézni a terhelést; automatikus változtatás nincs.');
  if (verdict === 'unknown_rir') return make('hold', 'low', 'Minden ismétlés megvolt, de a tényleges RIR nincs rögzítve, így nem biztos, hogy volt elég tartalék. A súly marad.');
  if (verdict === 'met') {
    const p = proposeIncrease(currentLoad, i.incrementKg, i.achievable);
    if (p.achievableKg === null) return make('hold', 'medium', `A felső ismétlésszám megvolt, de a felszereléseddel nincs ${formatKg(currentLoad)}-nál nagyobb összeállítható súly.`);
    const metStreak = sessions.slice(0, i.method.trendMinSessions).filter((s) => sessionVerdict(s.sets, i.prescribedSets, i.repMax, i.targetRir) === 'met').length;
    const confidence: Confidence = metStreak >= 2 ? 'high' : 'medium';
    const jump = p.largeJump ? ` A következő elérhető súly nagyobb lépés (+${formatKg(p.deltaKg ?? 0)}, ${p.deltaPct ?? '?'} %), mint a beállított ${formatKg(i.incrementKg)}; csak jóváhagyással.` : '';
    return make('increase', confidence, `Minden előírt munkasorozat elérte a ${i.repMax} ismétlést a cél RIR-rel.${jump}`, { loadKg: p.achievableKg, deltaKg: p.deltaKg, deltaPct: p.deltaPct, largeJump: p.largeJump });
  }
  // Missed: look back over comparable sessions before proposing a reduction.
  const recent = sessions.slice(0, i.method.trendMinSessions);
  const missedAll = recent.length >= i.method.trendMinSessions && recent.every((s) => sessionVerdict(s.sets, i.prescribedSets, i.repMax, i.targetRir) === 'missed');
  const sameLoad = recent.every((s) => comparableLoad(bestSet(s.sets) ?? s.sets[0] ?? { loadKg: null, addedKg: null, assistKg: null }) === currentLoad);
  if (missedAll && sameLoad && currentLoad > 0) {
    const target = currentLoad * (1 - i.method.reductionPct / 100);
    const down = nearestAchievable(i.achievable.filter((w) => w < currentLoad), target, 'nearest');
    if (down !== null) {
      const delta = Math.round((down - currentLoad) * 1000) / 1000;
      return make('reduce', 'medium', `${recent.length} egymást követő összehasonlítható edzésen sem sikerült a célt elérni ugyanazzal a súllyal. Mérsékelt csökkentés javasolt.`,
        { loadKg: down, deltaKg: delta, deltaPct: Math.round((delta / currentLoad) * 1000) / 10, largeJump: false }, recent.map((s) => s.sessionId));
    }
  }
  return make('hold', recent.length >= i.method.preliminaryMinSessions ? 'medium' : 'low', 'A cél most nem teljesült teljesen; egyetlen gyengébb edzés miatt nincs változtatás. A súly marad.');
}

export interface TrendResult {
  status: 'none' | 'preliminary' | 'improving' | 'stable' | 'declining';
  confidence: Confidence;
  sessions: number;
  /** Best e1RM (or load×reps proxy) per session, oldest first. */
  points: { sessionId: string; date: string; value: number }[];
  reasonHu: string;
}

/** Performance trend from comparable sessions (spec §5): none < preliminary < trend; never a probability. */
export function performanceTrend(history: readonly LoggedSet[], method: Pick<MethodConfig, 'trendMinSessions' | 'preliminaryMinSessions'>): TrendResult {
  const points = comparableSessions(history).map((s) => {
    const b = bestSet(s.sets);
    const load = b ? (comparableLoad(b) ?? 0) : 0;
    const value = b && b.reps !== null ? (e1rm(load, b.reps) ?? load * (1 + b.reps / 30)) : 0;
    return { sessionId: s.sessionId, date: s.date, value: Math.round(value * 100) / 100 };
  }).filter((p) => p.value > 0).reverse();
  const n = points.length;
  if (n < method.preliminaryMinSessions) return { status: 'none', confidence: 'low', sessions: n, points, reasonHu: 'Kevés az adat a trendhez.' };
  const first = points[0]?.value ?? 0;
  const lastV = points[n - 1]?.value ?? 0;
  const change = first > 0 ? (lastV - first) / first : 0;
  const dir: TrendResult['status'] = change > 0.01 ? 'improving' : change < -0.01 ? 'declining' : 'stable';
  if (n < method.trendMinSessions) return { status: 'preliminary', confidence: 'low', sessions: n, points, reasonHu: `Előzetes jelzés ${n} edzés alapján (${dir === 'improving' ? 'javuló' : dir === 'declining' ? 'csökkenő' : 'stagnáló'}).` };
  const confidence: Confidence = n >= method.trendMinSessions + 2 ? 'high' : 'medium';
  return { status: dir, confidence, sessions: n, points, reasonHu: dir === 'stable' ? `${n} összehasonlítható edzésen nincs érdemi változás: stagnálás.` : `${n} edzés alapján ${dir === 'improving' ? 'javuló' : 'csökkenő'} teljesítmény.` };
}

/**
 * Return after a break (spec §4): conservative, separate recommendation. Reduction by gap length is an
 * ENGINEERING ASSUMPTION: <14 days none, 14–27 −10 %, 28–55 −20 %, ≥56 −30 %, rounded down to an achievable load.
 */
export function returnRecommendation(exerciseRef: string, lastLoadKg: number | null, daysSinceLast: number, achievable: readonly number[]): Recommendation<{ loadKg: number | null; days: number }, { loadKg: number | null }> | null {
  if (daysSinceLast < 14) return null;
  const pct = daysSinceLast >= 56 ? 30 : daysSinceLast >= 28 ? 20 : 10;
  const target = lastLoadKg === null ? null : nearestAchievable(achievable, lastLoadKg * (1 - pct / 100), 'down');
  return {
    kind: 'return.start_load', severity: 'recommendation', confidence: lastLoadKg === null ? 'low' : 'medium', sourceIds: [],
    reasonHu: lastLoadKg === null ? `${daysSinceLast} nap kihagyás után óvatos, kézi kezdősúly javasolt; korábbi adat nincs.` : `${daysSinceLast} nap kihagyás után kb. ${pct} %-kal kisebb kezdősúly javasolt, fokozatos visszatéréssel.`,
    before: { loadKg: lastLoadKg, days: daysSinceLast }, after: { loadKg: target }, ruleVersion: RULE_VERSION,
    fingerprint: fingerprint('return', exerciseRef, pct), requiresApproval: true,
  };
}

/** One general fatigue signal from several exercises declining together and/or high reported fatigue (spec §3). */
export function fatigueSignal(trends: readonly TrendResult[], recentFatigueRatings: readonly (number | null)[]): { level: 'none' | 'possible'; reasonHu: string } {
  const declining = trends.filter((t) => t.status === 'declining').length;
  const ratings = recentFatigueRatings.filter((r): r is number => r !== null);
  const highFatigue = ratings.length >= 2 && ratings.reduce((a, b) => a + b, 0) / ratings.length >= 4;
  if (declining >= 2 || (declining >= 1 && highFatigue)) return { level: 'possible', reasonHu: `${declining} gyakorlatnál csökkenő teljesítmény${highFatigue ? ' és magas jelzett fáradtság' : ''}: könnyítés vagy deload megfontolható.` };
  return { level: 'none', reasonHu: 'Nincs általános fáradásra utaló jel.' };
}
