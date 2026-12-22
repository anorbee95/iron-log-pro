import type { EquipmentRow } from '@/data/schema/types.gen';

export type EquipmentDraft = Omit<EquipmentRow, 'id' | 'owner_id' | 'created_at' | 'updated_at' | 'device_id' | 'client_seq' | 'mutation_id' | 'revision' | 'server_updated_at' | 'deleted_at'>;

export function validateEquipment(e: EquipmentDraft): string | null {
  const pos = (v: number | null) => v !== null && v > 0;
  if (e.quantity < 1 || !Number.isInteger(e.quantity)) return 'A darabszám legalább 1 egész szám legyen.';
  if (['plate', 'dumbbell_fixed', 'kettlebell'].includes(e.kind) && !pos(e.unit_weight_kg)) return 'Add meg a súlyt (kg).';
  if (e.kind === 'barbell' && (e.bar_mass_kg === null || e.bar_mass_kg < 0)) return 'Add meg a rúd saját súlyát (kg).';
  if (e.kind === 'dumbbell_handle' && (e.bar_mass_kg === null || e.bar_mass_kg < 0)) return 'Add meg a kézisúlyzó-rúd súlyát (kg).';
  if ((e.kind === 'cable' || e.kind === 'machine') && (!pos(e.max_load_kg) || !pos(e.increment_kg))) return 'Add meg a maximális terhelést és a súlylépcsőt.';
  if (e.kind === 'cable' && e.supported_modes.length === 0) return 'Jelöld, hogy felső, alsó vagy mindkét csiga elérhető.';
  return null;
}
