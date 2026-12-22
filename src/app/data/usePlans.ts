import { useMemo } from 'react';
import { useTable } from '@/app/data/useTable';
import type { ProgramsRow, ProgramVersionsRow } from '@/data/schema/types.gen';
import { configOf } from '@/domain/program/repository';
import { nextWorkout, type NextWorkout, type ResolvedOccurrence } from '@/domain/program/schedule';
import type { PlanConfig } from '@/domain/program/types';
import { toLocalDate } from '@/lib/format';

export interface PlanView {
  program: ProgramsRow;
  version: ProgramVersionsRow | null;
  config: PlanConfig | null;
}

/** Programs with their current version, the active plan and its next workout. */
export function usePlans(now: () => Date = () => new Date()) {
  const programs = useTable('programs');
  const versions = useTable('program_versions');
  const days = useTable('plan_days');
  const occurrences = useTable('scheduled_occurrences');
  return useMemo(() => {
    if (!programs || !versions || !days || !occurrences) return null;
    const byId = new Map(versions.map((v) => [v.id, v]));
    const views: PlanView[] = programs.map((p) => {
      const version = p.current_version_id ? (byId.get(p.current_version_id) ?? null) : null;
      return { program: p, version, config: version ? configOf(version) : null };
    }).sort((a, b) => a.program.name.localeCompare(b.program.name, 'hu'));
    const active = views.find((v) => v.program.status === 'active') ?? null;
    let next: NextWorkout | null = null;
    let nextDayRow = null;
    if (active?.config && active.version) {
      const programVersionIds = new Set(versions.filter((v) => v.program_id === active.program.id).map((v) => v.id));
      const dayRows = new Map(days.filter((d) => programVersionIds.has(d.version_id)).map((d) => [d.id, d]));
      const resolved: ResolvedOccurrence[] = occurrences
        .filter((o) => o.state !== 'planned' && dayRows.has(o.day_id))
        .map((o) => ({ ordinal: dayRows.get(o.day_id)?.ordinal ?? 0, state: o.state as 'completed' | 'skipped', date: o.scheduled_date ?? '', resolvedAt: o.resolved_at ?? o.updated_at }));
      next = nextWorkout(active.config, resolved, toLocalDate(now()));
      const idx = next ? active.config.days.findIndex((d) => d.id === next?.day.id) : -1;
      nextDayRow = days.find((d) => d.version_id === active.version?.id && d.ordinal === idx) ?? null;
    }
    return { views, active, next, nextDayRow, versions };
  }, [programs, versions, days, occurrences, now]);
}
