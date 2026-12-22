import { useMemo } from 'react';
import { usePlans } from '@/app/data/usePlans';
import { useTable } from '@/app/data/useTable';
import { cycleProgress, type CycleProgress } from '@/engine/cycle';

/** Mesocycles (newest first), the running one with its weeks and live progress. */
export function useCycles() {
  const cycles = useTable('mesocycles');
  const weeks = useTable('cycle_weeks');
  const occurrences = useTable('scheduled_occurrences');
  const macros = useTable('macrocycles');
  const plans = usePlans();
  return useMemo(() => {
    if (!cycles || !weeks || !occurrences || !macros || !plans) return null;
    const sorted = [...cycles].sort((a, b) => (b.started_on ?? '').localeCompare(a.started_on ?? ''));
    const running = sorted.find((c) => c.status === 'active' || c.status === 'paused') ?? null;
    let progress: CycleProgress | null = null;
    let currentWeekRow = null;
    if (running) {
      const myWeeks = weeks.filter((w) => w.mesocycle_id === running.id).sort((a, b) => a.week_index - b.week_index);
      const weekIndexById = new Map(myWeeks.map((w) => [w.id, w.week_index]));
      const occ = occurrences.filter((o) => o.cycle_week_id && weekIndexById.has(o.cycle_week_id)).map((o) => ({ weekIndex: weekIndexById.get(o.cycle_week_id ?? '') ?? 0, state: o.state }));
      const version = plans.versions.find((v) => v.id === running.program_version_id);
      const daysPerWeek = version ? (version.configuration as { days?: unknown[] }).days?.length ?? 1 : 1;
      progress = cycleProgress(running.length_weeks, daysPerWeek, occ, running.status === 'paused', running.current_week);
      currentWeekRow = myWeeks.find((w) => w.week_index === progress?.currentWeek) ?? null;
    }
    return { cycles: sorted, running, progress, currentWeekRow, macros: [...macros].sort((a, b) => (a.start_date ?? '').localeCompare(b.start_date ?? '')), plans };
  }, [cycles, weeks, occurrences, macros, plans]);
}
