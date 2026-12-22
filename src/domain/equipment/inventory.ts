import type { EquipmentRow } from '@/data/schema/types.gen';
import type { Implement, Requirement } from '@/domain/exercise/taxonomy';
import { addedLoadWeights, adjustableDumbbellWeights, barbellWeights, fixedWeights, stackWeights, type Stock } from '@/engine/weights';

export type MachineKey = 'leg_press' | 'leg_curl' | 'leg_extension' | 'machine_chest' | 'machine_row' | 'smith';
export const MACHINES: Record<MachineKey, string> = {
  leg_press: 'Lábtoló gép', leg_curl: 'Lábhajlító gép', leg_extension: 'Combfeszítő gép',
  machine_chest: 'Mellgép', machine_row: 'Gépi evezés', smith: 'Smith-gép',
};

type Eq = Pick<EquipmentRow, 'kind' | 'name' | 'bar_mass_kg' | 'unit_weight_kg' | 'quantity' | 'max_load_kg' | 'increment_kg' | 'supported_modes' | 'constraints' | 'deleted_at'>;

const live = (rows: readonly Eq[]) => rows.filter((r) => r.deleted_at === null && r.quantity > 0);
const machineKey = (r: Eq) => (r.constraints && typeof r.constraints === 'object' && !Array.isArray(r.constraints) ? (r.constraints.machine as MachineKey | undefined) : undefined);

/** What the owner's equipment allows (hard constraint for exercise selection and generation). */
export function capabilities(rows: readonly Eq[]): Set<Requirement> {
  const caps = new Set<Requirement>();
  for (const r of live(rows)) {
    switch (r.kind) {
      case 'barbell': caps.add(r.supported_modes.includes('ez') ? 'ez_bar' : 'barbell'); break;
      case 'dumbbell_fixed': case 'dumbbell_handle': caps.add('dumbbells'); break;
      case 'kettlebell': caps.add('kettlebell'); break;
      case 'bench': caps.add('bench'); if (r.supported_modes.includes('incline')) caps.add('incline_bench'); break;
      case 'rack': caps.add('rack'); break;
      case 'pullup_bar': caps.add('pullup_bar'); break;
      case 'dip_bar': caps.add('dip_bar'); break;
      case 'band': caps.add('band'); break;
      case 'cable':
        if (r.supported_modes.includes('high')) caps.add('cable_high');
        if (r.supported_modes.includes('low')) caps.add('cable_low');
        break;
      case 'machine': { const m = machineKey(r); if (m) caps.add(m); break; }
      default: break;
    }
  }
  return caps;
}

/**
 * Plates by fit: supported_modes 'bar' (olympic/bar bore) and/or 'dumbbell' (handle bore).
 * Empty supported_modes = fits both.
 */
const plates = (rows: readonly Eq[], fit: 'bar' | 'dumbbell'): Stock[] =>
  live(rows)
    .filter((r) => r.kind === 'plate' && r.unit_weight_kg && (r.supported_modes.length === 0 || r.supported_modes.includes(fit)))
    .map((r) => ({ weightKg: r.unit_weight_kg ?? 0, count: r.quantity }));

/**
 * Achievable loads for an exercise's implement. Dumbbell and kettlebell values are per implement.
 * For bodyweight exercises the list is the possible *added* load. Returns [] when nothing fits.
 */
export function achievableLoads(rows: readonly Eq[], implement: Implement, opts: { unilateral?: boolean; requirement?: Requirement } = {}): number[] {
  const all = live(rows);
  const need: 1 | 2 = opts.unilateral ? 1 : 2;
  const merge = (lists: number[][]) => [...new Set(lists.flat())].sort((a, b) => a - b);
  switch (implement) {
    case 'barbell':
    case 'ez_bar': {
      const bars = all.filter((r) => r.kind === 'barbell' && (implement === 'ez_bar') === r.supported_modes.includes('ez'));
      return merge(bars.map((b) => barbellWeights(b.bar_mass_kg ?? 0, plates(rows, 'bar'))));
    }
    case 'dumbbell': {
      const fixed = all.filter((r) => r.kind === 'dumbbell_fixed').map((r) => ({ weightKg: r.unit_weight_kg ?? 0, count: r.quantity }));
      const handles = all.filter((r) => r.kind === 'dumbbell_handle');
      return merge([fixedWeights(fixed, need), ...handles.map((h) => adjustableDumbbellWeights(h.bar_mass_kg ?? 0, h.quantity, plates(rows, 'dumbbell'), need))]);
    }
    case 'kettlebell':
      return fixedWeights(all.filter((r) => r.kind === 'kettlebell').map((r) => ({ weightKg: r.unit_weight_kg ?? 0, count: r.quantity })), need);
    case 'cable': {
      const mode = opts.requirement === 'cable_low' ? 'low' : 'high';
      const c = all.find((r) => r.kind === 'cable' && r.supported_modes.includes(mode));
      return c ? stackWeights(c.increment_kg ?? 0, c.max_load_kg ?? 0, c.increment_kg ?? 0) : [];
    }
    case 'machine': {
      const m = all.find((r) => r.kind === 'machine' && machineKey(r) === opts.requirement);
      return m ? stackWeights(m.increment_kg ?? 0, m.max_load_kg ?? 0, m.increment_kg ?? 0) : [];
    }
    case 'bodyweight': {
      const dbs = all.filter((r) => r.kind === 'dumbbell_fixed' || r.kind === 'kettlebell').map((r) => ({ weightKg: r.unit_weight_kg ?? 0, count: r.quantity }));
      return addedLoadWeights(plates(rows, 'bar'), dbs);
    }
  }
}

const MACHINE_REQS: readonly Requirement[] = ['leg_press', 'leg_curl', 'leg_extension', 'machine_chest', 'machine_row'];

/** Achievable loads for a catalog exercise (picks the cable/machine requirement it depends on). */
export function achievableForExercise(rows: readonly Eq[], e: { implement: Implement; unilateral: boolean; requires: readonly Requirement[] }): number[] {
  const requirement = e.requires.find((r) => r.startsWith('cable') || MACHINE_REQS.includes(r)) ?? e.requires[0];
  return achievableLoads(rows, e.implement, { unilateral: e.unilateral, ...(requirement ? { requirement } : {}) });
}

/** The bar and bar-fit plates used for a barbell / EZ-bar exercise (plate calculator); null if none. */
export function barbellSetup(rows: readonly Eq[], implement: Implement): { barKg: number; plates: Stock[] } | null {
  if (implement !== 'barbell' && implement !== 'ez_bar') return null;
  const bar = live(rows).find((r) => r.kind === 'barbell' && (implement === 'ez_bar') === r.supported_modes.includes('ez'));
  return bar ? { barKg: bar.bar_mass_kg ?? 0, plates: plates(rows, 'bar') } : null;
}
