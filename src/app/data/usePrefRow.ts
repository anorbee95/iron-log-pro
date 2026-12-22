import { useCallback, useRef } from 'react';
import { useData } from '@/app/data/DataProvider';
import { useTable } from '@/app/data/useTable';
import type { PreferencesRow } from '@/data/schema/types.gen';

type Editable = Omit<PreferencesRow, 'id' | 'owner_id' | 'created_at' | 'updated_at' | 'device_id' | 'client_seq' | 'mutation_id' | 'revision' | 'server_updated_at' | 'deleted_at'>;
type Patch = Partial<Editable> | ((current: PreferencesRow | null) => Partial<Editable>);

export const PREF_DEFAULTS: Editable = {
  theme: 'system', accent: 'lime', motion: 'system', logo_concept: null, dashboard_order: null, hidden_cards: null, progress_step_kg: 2, auto_timer: true, coach_enabled: true, reminder_settings: null,
};

/**
 * The synced preferences row (one per owner) and a serialised patch-save. Each save reads the row as
 * stored right now, so rapid taps never overwrite each other with a stale copy.
 */
export function usePrefRow() {
  const { store } = useData();
  const rows = useTable('preferences');
  const row = rows?.find((r) => r.deleted_at === null) ?? null;
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const save = useCallback((patch: Patch) => {
    const run = queue.current.then(async () => {
      const current = (await store.list('preferences')).find((r) => r.deleted_at === null) ?? null;
      const p = typeof patch === 'function' ? patch(current) : patch;
      await store.put('preferences', { ...PREF_DEFAULTS, ...(current ?? {}), ...p } as never);
    });
    queue.current = run.catch(() => undefined);
    return run;
  }, [store]);
  return { loaded: rows !== undefined, row, save };
}
