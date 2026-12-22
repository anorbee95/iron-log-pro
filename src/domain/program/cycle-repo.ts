import type { LocalStore } from '@/data/local/store';
import type { MacrocyclesRow, MesocyclesRow } from '@/data/schema/types.gen';
import { planCycleWeeks } from '@/engine/cycle';
import type { MethodConfig } from '@/engine/method';

export class CycleError extends Error {
  override name = 'CycleError';
}

/** Starts a mesocycle for a plan version with weekly targets; only one active or paused cycle at a time. */
export async function startMesocycle(store: LocalStore, input: { programVersionId: string; macrocycleId: string | null; method: MethodConfig; today: string; uuid: () => string }): Promise<MesocyclesRow> {
  const cycles = await store.list('mesocycles');
  if (cycles.some((c) => c.status === 'active' || c.status === 'paused')) throw new CycleError('Már fut egy mezociklus. Előbb zárd le vagy szakítsd meg.');
  const id = input.uuid();
  const ordinal = cycles.filter((c) => c.macrocycle_id === input.macrocycleId).length;
  const weeks = planCycleWeeks(input.method);
  type Item = Parameters<LocalStore['putBatch']>[0][number];
  const items: Item[] = [
    { table: 'mesocycles', data: { id, macrocycle_id: input.macrocycleId, program_version_id: input.programVersionId, ordinal, length_weeks: input.method.cycleLengthWeeks, status: 'active', current_week: 1, profile_snapshot: input.method as never, started_on: input.today, ended_on: null } },
    ...weeks.map((w): Item => ({ table: 'cycle_weeks', data: { mesocycle_id: id, week_index: w.weekIndex, phase: w.phase, target_rir: w.targetRir, volume_target: null, deload_config: { volumeFactor: w.volumeFactor, loadFactor: w.loadFactor } as never } })),
  ];
  const [cycle] = await store.putBatch(items);
  return cycle as MesocyclesRow;
}

export async function setCycleStatus(store: LocalStore, cycle: MesocyclesRow, status: MesocyclesRow['status'], currentWeek: number, today: string): Promise<void> {
  await store.put('mesocycles', { ...cycle, status, current_week: currentWeek, ended_on: status === 'completed' || status === 'cancelled' ? today : cycle.ended_on });
}

export interface Milestone {
  label: string;
  date: string | null;
  done: boolean;
}

export async function saveMacrocycle(store: LocalStore, data: Pick<MacrocyclesRow, 'label' | 'goal' | 'start_date' | 'end_date'> & { id?: string; milestones: Milestone[] }): Promise<MacrocyclesRow> {
  return store.put('macrocycles', { ...data, milestones: data.milestones as never });
}
