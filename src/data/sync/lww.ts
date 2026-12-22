import type { SyncMeta } from '@/data/schema/types.gen';

type LwwKey = Pick<SyncMeta, 'updated_at' | 'device_id' | 'client_seq'>;

/** Byte-order string compare (matches Postgres `collate "C"` for ASCII device ids). */
const cmpStr = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Record-level last-write-wins order, identical to pro.lww_newer on the server:
 * logical edit time, then device id, then per-device sequence. Returns >0 when `a` wins.
 */
export function compareLww(a: LwwKey, b: LwwKey): number {
  const ta = Date.parse(a.updated_at);
  const tb = Date.parse(b.updated_at);
  if (ta !== tb) return ta < tb ? -1 : 1;
  const d = cmpStr(a.device_id, b.device_id);
  if (d !== 0) return d;
  return a.client_seq === b.client_seq ? 0 : a.client_seq < b.client_seq ? -1 : 1;
}

export const isNewer = (a: LwwKey, b: LwwKey) => compareLww(a, b) > 0;
