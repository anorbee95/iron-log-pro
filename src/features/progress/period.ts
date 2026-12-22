import type { MesocyclesRow } from '@/data/schema/types.gen';
import { cycleOf, periodOf, type Period, type PeriodKind } from '@/domain/stats/metrics';

export const KIND_LABELS: Record<PeriodKind, string> = { week: 'Hét', month: 'Hónap', year: 'Év', cycle: 'Ciklus' };

/** Resolves a period kind + offset (0 = current). Cycle offsets walk the mesocycle list from the latest. */
export function resolvePeriod(kind: PeriodKind, offset: number, today: string, cycles: readonly MesocyclesRow[]): Period | null {
  if (kind !== 'cycle') return periodOf(kind, today, offset);
  const i = cycles.length - 1 + offset;
  const c = cycles[i];
  return c ? cycleOf(c, today, i + 1) : null;
}

export function download(name: string, data: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
