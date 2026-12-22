import { useMemo } from 'react';
import { useStats } from '@/app/data/useStats';
import { useTable } from '@/app/data/useTable';
import { visibleAdvice } from '@/domain/coach/lifecycle';
import { addDays } from '@/domain/stats/metrics';
import { muscleVolume } from '@/domain/stats/muscles';
import { generateAdvice } from '@/engine/coach';
import { toLocalDate } from '@/lib/format';

/** Iron Coach advice for now (generated live, nothing stored until a decision). */
export function useCoach() {
  const stats = useStats();
  const decisions = useTable('recommendations');
  const prefs = useTable('preferences');
  const occurrences = useTable('scheduled_occurrences');
  return useMemo(() => {
    if (!stats || !decisions || !prefs || !occurrences) return null;
    const enabled = prefs.find((p) => p.deleted_at === null)?.coach_enabled ?? true;
    const today = toLocalDate(new Date());
    const { ctx } = stats;
    const muscles = muscleVolume(stats.ds, { start: addDays(today, -27), end: today }, today, { priorities: stats.priorities, planned: stats.planned });
    const completed = stats.cycles.filter((c) => c.status === 'completed' && c.ended_on).sort((a, b) => (b.ended_on ?? '').localeCompare(a.ended_on ?? ''))[0];
    const all = enabled ? generateAdvice({
      today, plan: stats.plans.active?.config ? { config: stats.plans.active.config } : null, lookup: (r) => ctx.byId.get(r), entries: ctx.catalog.entries, caps: ctx.catalog.caps,
      achievableFor: ctx.achievableFor, history: ctx.history, ds: stats.ds, method: ctx.method.config, muscles, reviews: stats.reviews, occurrences,
      lastCompletedCycle: completed?.ended_on ? { id: completed.id, endedOn: completed.ended_on } : null,
    }) : [];
    return { enabled, all, visible: visibleAdvice(all, decisions, today), decisions, stats, today };
  }, [stats, decisions, prefs, occurrences]);
}
