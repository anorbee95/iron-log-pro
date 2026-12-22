import type { LocalStore } from '@/data/local/store';
import type { MethodProfilesRow } from '@/data/schema/types.gen';
import { PRESETS, RULE_VERSION, methodConfigSchema, type MethodConfig, type PresetKey } from '@/engine/method';

/** The selected methodology; falls back to the hypertrophy preset when nothing is chosen yet. */
export function activeMethod(rows: readonly MethodProfilesRow[]): { key: PresetKey | 'custom'; name: string; config: MethodConfig; ruleVersion: string } {
  const sel = rows.find((r) => r.is_selected);
  if (sel) {
    const parsed = methodConfigSchema.safeParse(sel.config);
    if (parsed.success) return { key: sel.kind === 'custom' ? 'custom' : (sel.preset_key as PresetKey), name: sel.name, config: parsed.data, ruleVersion: sel.rule_version };
  }
  return { key: 'hypertrophy', name: PRESETS.hypertrophy.name, config: PRESETS.hypertrophy.config, ruleVersion: RULE_VERSION };
}

/** Exactly one selected profile: deselect first, then select (server partial unique index). */
export async function selectMethod(store: LocalStore, rows: readonly MethodProfilesRow[], key: PresetKey | 'custom'): Promise<void> {
  for (const r of rows) if (r.is_selected) await store.put('method_profiles', { ...r, is_selected: false });
  const existing = key === 'custom' ? rows.find((r) => r.kind === 'custom') : rows.find((r) => r.kind === 'preset' && r.preset_key === key);
  if (existing) await store.put('method_profiles', { ...existing, is_selected: true });
  else if (key === 'custom') await store.put('method_profiles', { kind: 'custom', preset_key: null, name: 'Saját profil', goal: null, config: PRESETS.hypertrophy.config as never, rule_version: 'custom-1', is_selected: true });
  else await store.put('method_profiles', { kind: 'preset', preset_key: key, name: PRESETS[key].name, goal: key, config: PRESETS[key].config as never, rule_version: RULE_VERSION, is_selected: true });
}

/** Saving the custom profile bumps its rule version; earlier recommendations keep the version they were made with. */
export async function saveCustomMethod(store: LocalStore, row: MethodProfilesRow, config: MethodConfig): Promise<void> {
  const n = Number(/^custom-(\d+)$/.exec(row.rule_version)?.[1] ?? '0') + 1;
  await store.put('method_profiles', { ...row, config: config as never, rule_version: `custom-${n}` });
}
