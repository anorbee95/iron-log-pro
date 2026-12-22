import { isCompatible, type CatalogEntry } from '@/domain/exercise/catalog';
import { MUSCLES, PATTERNS, type Muscle, type Pattern, type Requirement } from '@/domain/exercise/taxonomy';
import { blocks } from './edit';
import { estimateDaySeconds, weeklyDirectSets, weeklyFrequency } from './estimate';
import type { PlanConfig } from './types';

export type CheckSeverity = 'warning' | 'info';
export interface PlanCheckIssue {
  severity: CheckSeverity;
  code: string;
  message: string;
  dayId?: string;
  exerciseId?: string;
}

export interface MusclePriority {
  muscle_id: string;
  priority: number;
  target_min_sets: number | null;
  target_max_sets: number | null;
}

export interface CheckContext {
  catalog: readonly CatalogEntry[];
  caps: ReadonlySet<Requirement>;
  priorities: readonly MusclePriority[];
  preferredMinutes: number | null;
  avoidPatterns: readonly Pattern[];
}

const PUSH: Pattern[] = ['horizontal_push', 'vertical_push', 'dip', 'fly'];
const PULL: Pattern[] = ['horizontal_pull', 'vertical_pull', 'rear_fly'];

/** Advisory plan review (ILP-04-07). Never changes the plan; issues explain, proposals need approval. */
export function checkPlan(config: PlanConfig, ctx: CheckContext): PlanCheckIssue[] {
  const byId = new Map(ctx.catalog.map((e) => [e.id, e]));
  const lookup = (ref: string) => byId.get(ref);
  const out: PlanCheckIssue[] = [];

  for (const d of config.days) {
    for (const e of d.exercises) {
      const ex = lookup(e.exerciseRef);
      if (!ex) { out.push({ severity: 'warning', code: 'unknown_exercise', message: `„${d.label}”: ismeretlen vagy törölt gyakorlat.`, dayId: d.id, exerciseId: e.id }); continue; }
      if (!isCompatible(ex, ctx.caps)) out.push({ severity: 'warning', code: 'incompatible', message: `„${ex.nameHu}” nem végezhető el a megadott felszereléssel.`, dayId: d.id, exerciseId: e.id });
      if (ex.pref?.excluded) out.push({ severity: 'warning', code: 'excluded', message: `„${ex.nameHu}” kizártként van megjelölve.`, dayId: d.id, exerciseId: e.id });
      if (ctx.avoidPatterns.includes(ex.pattern)) out.push({ severity: 'warning', code: 'avoided_pattern', message: `„${ex.nameHu}”: a profilodban kerülendőnek jelölted ezt a mozgást (${PATTERNS[ex.pattern]}).`, dayId: d.id, exerciseId: e.id });
    }
    const limit = d.timeLimitMinutes ?? ctx.preferredMinutes;
    const minutes = Math.round(estimateDaySeconds(d) / 60);
    if (limit !== null && minutes > limit) out.push({ severity: 'info', code: 'over_time', message: `„${d.label}”: becsült időtartam ${minutes} perc, az időkeret ${limit} perc.`, dayId: d.id });
    if (d.exercises.length === 0) out.push({ severity: 'info', code: 'empty_day', message: `„${d.label}”: még nincs gyakorlat.`, dayId: d.id });
  }

  const direct = weeklyDirectSets(config, lookup);
  const freq = weeklyFrequency(config, lookup);
  for (const p of ctx.priorities) {
    const m = p.muscle_id as Muscle;
    if (!MUSCLES[m]) continue;
    const sets = direct.get(m) ?? 0;
    if (p.target_min_sets !== null && sets < p.target_min_sets) out.push({ severity: 'info', code: 'volume_low', message: `${MUSCLES[m]}: heti ${sets} közvetlen sorozat, a cél legalább ${p.target_min_sets}.` });
    if (p.target_max_sets !== null && sets > p.target_max_sets) out.push({ severity: 'info', code: 'volume_high', message: `${MUSCLES[m]}: heti ${sets} közvetlen sorozat, a cél legfeljebb ${p.target_max_sets}.` });
    if (p.priority >= 2 && (freq.get(m) ?? 0) < 2) out.push({ severity: 'info', code: 'frequency_low', message: `${MUSCLES[m]} kiemelt, de hetente csak ${freq.get(m) ?? 0} napon kap közvetlen munkát.` });
  }

  const count = (patterns: Pattern[]) => config.days.flatMap((d) => d.exercises).reduce((s, e) => s + (patterns.includes(lookup(e.exerciseRef)?.pattern as Pattern) ? e.workSets : 0), 0);
  const push = count(PUSH);
  const pull = count(PULL);
  if (push > 0 && pull > 0 && Math.max(push, pull) / Math.min(push, pull) > 1.5) {
    out.push({ severity: 'info', code: 'push_pull_balance', message: `Nyomó és húzó sorozatok aránya ${push}:${pull}. Érdemes közelíteni egymáshoz.` });
  }

  if (config.schedulingMode === 'weekdays') {
    const sorted = [...config.days].filter((d) => d.weekday !== null).sort((a, b) => (a.weekday ?? 0) - (b.weekday ?? 0));
    sorted.forEach((d, i) => {
      const next = sorted[(i + 1) % sorted.length];
      if (!next || next === d) return;
      const gap = ((next.weekday ?? 0) - (d.weekday ?? 0) + 7) % 7;
      if (gap !== 1) return;
      const setsBy = (day: typeof d) => { const m = new Map<Muscle, number>(); for (const e of day.exercises) { const ex = lookup(e.exerciseRef); if (ex) m.set(ex.primaryMuscle, (m.get(ex.primaryMuscle) ?? 0) + e.workSets); } return m; };
      const a = setsBy(d);
      const b = setsBy(next);
      for (const [m, s] of a) if (s >= 6 && (b.get(m) ?? 0) >= 6) out.push({ severity: 'info', code: 'recovery', message: `${MUSCLES[m]}: egymást követő napokon (${d.label}, ${next.label}) is legalább 6 sorozat. Kevés lehet a regeneráció.` });
    });
  }
  return out;
}

export interface ShorteningProposal {
  dayId: string;
  beforeMinutes: number;
  afterMinutes: number;
  /** exerciseId → new work set count. */
  changes: { exerciseId: string; from: number; to: number }[];
}

/**
 * Compromise proposal when a day exceeds its time limit: remove one work set at a time from the last
 * blocks first (never below 2 sets, never the first block) until it fits. A preview only — the caller
 * applies it as a new plan version after explicit approval.
 */
export function proposeShortening(config: PlanConfig, dayId: string, limitMinutes: number): ShorteningProposal | null {
  const day = config.days.find((d) => d.id === dayId);
  if (!day) return null;
  const before = Math.round(estimateDaySeconds(day) / 60);
  if (before <= limitMinutes) return null;
  const work = structuredClone(day);
  const bs = blocks(work.exercises);
  let changed = true;
  while (Math.round(estimateDaySeconds(work) / 60) > limitMinutes && changed) {
    changed = false;
    for (let bi = bs.length - 1; bi >= 1; bi--) {
      const block = bs[bi] ?? [];
      if (block.every((e) => e.workSets > 2)) {
        block.forEach((e) => { e.workSets -= 1; });
        changed = true;
        break;
      }
    }
  }
  const changes = work.exercises.map((e, i) => ({ exerciseId: e.id, from: day.exercises[i]?.workSets ?? e.workSets, to: e.workSets })).filter((c) => c.from !== c.to);
  if (changes.length === 0) return null;
  return { dayId, beforeMinutes: before, afterMinutes: Math.round(estimateDaySeconds(work) / 60), changes };
}

export function applyShortening(config: PlanConfig, p: ShorteningProposal): PlanConfig {
  return { ...config, days: config.days.map((d) => (d.id !== p.dayId ? d : { ...d, exercises: d.exercises.map((e) => { const c = p.changes.find((x) => x.exerciseId === e.id); return c ? { ...e, workSets: c.to, setOverrides: e.setOverrides.filter((o) => o.setIndex < c.to) } : e; }) })) };
}
