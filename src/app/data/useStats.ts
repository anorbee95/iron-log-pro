import { useMemo } from 'react';
import { usePlans } from '@/app/data/usePlans';
import { useTable } from '@/app/data/useTable';
import { useTrainingContext } from '@/app/data/useWorkout';
import { buildDataset } from '@/domain/stats/dataset';
import { plannedDirectSets } from '@/domain/stats/muscles';
import { allTimeBests, recordEvents } from '@/domain/stats/records';

/** Statistics dataset, derived records and plan context (recomputed whenever any source table changes). */
export function useStats() {
  const ctx = useTrainingContext();
  const occurrences = useTable('scheduled_occurrences');
  const weights = useTable('weight_entries');
  const cycles = useTable('mesocycles');
  const priorities = useTable('muscle_priorities');
  const reviews = useTable('session_reviews');
  const plans = usePlans();
  return useMemo(() => {
    if (!ctx || !occurrences || !weights || !cycles || !priorities || !plans || !reviews) return null;
    const lookup = (ref: string) => ctx.byId.get(ref);
    const ds = buildDataset({ sessions: ctx.sessions, exercises: ctx.sesEx, sets: ctx.sets, occurrences, weights, cycles, lookup });
    const events = recordEvents(ds);
    const activeConfig = plans.active?.config ?? null;
    const plannedWeekdays = activeConfig?.schedulingMode === 'weekdays' ? activeConfig.days.map((d) => d.weekday).filter((w): w is number => w !== null) : [];
    return {
      ds, events, bests: allTimeBests(ds), ctx, priorities, plans, reviews,
      planned: activeConfig ? plannedDirectSets(activeConfig, lookup) : null, plannedWeekdays,
      cycles: [...cycles].filter((c) => c.deleted_at === null && c.started_on).sort((a, b) => (a.started_on ?? '').localeCompare(b.started_on ?? '')),
    };
  }, [ctx, occurrences, weights, cycles, priorities, plans, reviews]);
}
