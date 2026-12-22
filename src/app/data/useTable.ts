import { useEffect, useMemo, useState } from 'react';
import { useData } from '@/app/data/DataProvider';
import type { TableName, TableRows } from '@/data/schema/types.gen';
import { capabilities } from '@/domain/equipment/inventory';
import { buildCatalog } from '@/domain/exercise/catalog';

/** Live (non-deleted) rows of a table; re-reads whenever that table changes locally or via sync. Null while loading. */
export function useTable<T extends TableName>(table: T): TableRows[T][] | null {
  const { store } = useData();
  const [rows, setRows] = useState<TableRows[T][] | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => void store.list(table).then((r) => { if (alive) setRows(r); });
    load();
    const off = store.subscribe((t) => { if (t === table) load(); });
    return () => { alive = false; off(); };
  }, [store, table]);
  return rows;
}

/** Seed + custom exercises with preferences, and the owner's equipment capabilities. */
export function useCatalog() {
  const custom = useTable('exercises');
  const prefs = useTable('exercise_preferences');
  const equipment = useTable('equipment');
  return useMemo(() => {
    if (!custom || !prefs || !equipment) return null;
    return { entries: buildCatalog(custom, prefs), caps: capabilities(equipment), equipment, prefs, custom };
  }, [custom, prefs, equipment]);
}
