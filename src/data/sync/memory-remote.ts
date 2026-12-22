import type { TableName, TableRows } from '@/data/schema/types.gen';
import { isNewer } from '@/data/sync/lww';
import type { PullRow, PushMutation, PushResult, RemoteAdapter } from '@/data/sync/types';

/**
 * In-memory server with the same contract as pro.sync_push / pro.sync_pull (idempotency registry,
 * record-level LWW incl. tombstones, owner check, monotonic change sequence). Test double only.
 */
export class MemoryRemote implements RemoteAdapter {
  rows = new Map<string, TableRows[TableName]>();
  mutations = new Set<string>();
  log: PullRow[] = [];
  offline = false;
  files = new Map<string, Blob>();
  readonly photos = {
    upload: async (path: string, blob: Blob) => { if (this.offline) throw new TypeError('Failed to fetch'); this.files.set(path, blob); },
    remove: async (path: string) => { if (this.offline) throw new TypeError('Failed to fetch'); this.files.delete(path); },
    signedUrl: async (path: string, seconds: number) => `memory://${path}?expires=${seconds}`,
  };
  failNextPush = false;
  private seq = 0;

  constructor(readonly ownerId: string) {}

  async push(muts: PushMutation[]): Promise<PushResult[]> {
    if (this.offline) throw new TypeError('Failed to fetch');
    if (this.failNextPush) {
      this.failNextPush = false;
      throw new TypeError('Failed to fetch');
    }
    return muts.map((m) => {
      if (this.mutations.has(m.mutation_id)) return { mutation_id: m.mutation_id, status: 'duplicate', revision: null };
      if (m.record.owner_id !== this.ownerId) return { mutation_id: m.mutation_id, status: 'rejected_owner', revision: null };
      const key = `${m.table}:${m.record.id}`;
      const existing = this.rows.get(key);
      this.mutations.add(m.mutation_id);
      if (existing && !isNewer(m.record, existing)) return { mutation_id: m.mutation_id, status: 'stale', revision: existing.revision };
      const revision = (existing?.revision ?? 0) + 1;
      const row = { ...m.record, revision, created_at: existing?.created_at ?? m.record.created_at } as TableRows[TableName];
      this.rows.set(key, row);
      this.log.push({ seq: ++this.seq, table_name: m.table, record: row });
      return { mutation_id: m.mutation_id, status: 'applied', revision };
    });
  }

  async pull(cursor: number, limit: number): Promise<PullRow[]> {
    if (this.offline) throw new TypeError('Failed to fetch');
    return this.log.filter((r) => r.seq > cursor).slice(0, limit);
  }
}
