import type { ProDatabase, OutboxEntry, PhotoBlobEntry } from '@/data/local/db';
import { SYNC_TABLES, type SyncMeta, type TableName, type TableRows } from '@/data/schema/types.gen';
import { isNewer } from '@/data/sync/lww';

export type NewRecord<T extends TableName> = Omit<TableRows[T], keyof SyncMeta> & { id?: string; created_at?: string };

export interface StoreContext {
  ownerId: string;
  now: () => number;
  uuid: () => string;
}

type Listener = (table: TableName) => void;

const META_DEVICE = 'device_id';
const META_CLOCK = 'logical_clock';
const META_SEQ = 'client_seq';

/**
 * Local source of truth. Every write stores the record and its outbox mutation in ONE IndexedDB
 * transaction, so a saved change is never lost and never silently left unsynced.
 */
export class LocalStore {
  private listeners = new Set<Listener>();

  constructor(readonly db: ProDatabase, readonly ctx: StoreContext) {}

  subscribe(l: Listener): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }

  private emit(table: TableName) {
    this.listeners.forEach((l) => l(table));
  }

  async deviceId(): Promise<string> {
    const tx = this.db.transaction('meta', 'readwrite');
    const existing = await tx.store.get(META_DEVICE);
    if (existing && typeof existing.value === 'string') {
      await tx.done;
      return existing.value;
    }
    const id = `d-${this.ctx.uuid()}`;
    await tx.store.put({ key: META_DEVICE, value: id });
    await tx.done;
    return id;
  }

  async get<T extends TableName>(table: T, id: string): Promise<TableRows[T] | undefined> {
    return (await this.db.get(table, id)) as TableRows[T] | undefined;
  }

  /** All records including tombstones (cleanup jobs such as photo file removal). */
  async listAll<T extends TableName>(table: T): Promise<TableRows[T][]> {
    return (await this.db.getAll(table)) as TableRows[T][];
  }

  /** Live (non-deleted) records. */
  async list<T extends TableName>(table: T): Promise<TableRows[T][]> {
    const all = (await this.db.getAll(table)) as TableRows[T][];
    return all.filter((r) => r.deleted_at === null);
  }

  async put<T extends TableName>(table: T, data: NewRecord<T>): Promise<TableRows[T]> {
    const deviceId = await this.deviceId();
    const tx = this.db.transaction([table, 'outbox', 'meta'], 'readwrite');
    const stamp = await this.stamp(tx.objectStore('meta'));
    const existing = data.id ? ((await tx.objectStore(table).get(data.id)) as TableRows[T] | undefined) : undefined;
    const id = data.id ?? this.ctx.uuid();
    const mutationId = this.ctx.uuid();
    const record = {
      ...existing,
      ...data,
      id,
      owner_id: this.ctx.ownerId,
      created_at: existing?.created_at ?? data.created_at ?? stamp.iso,
      updated_at: stamp.iso,
      device_id: deviceId,
      client_seq: stamp.seq,
      mutation_id: mutationId,
      revision: existing?.revision ?? 0,
      server_updated_at: existing?.server_updated_at ?? stamp.iso,
      deleted_at: existing?.deleted_at ?? null,
    } as TableRows[T];
    await tx.objectStore(table).put(record as never);
    await tx.objectStore('outbox').add(this.outboxEntry(table, record, stamp.iso));
    await tx.done;
    this.emit(table);
    return record;
  }

  /**
   * Writes several records (possibly in different tables) in ONE transaction, in the given order, each
   * with its own outbox mutation — all or nothing. Order parents before children.
   */
  async putBatch(items: { [T in TableName]: { table: T; data: NewRecord<T> } }[TableName][], opts: { deleteDraft?: string } = {}): Promise<TableRows[TableName][]> {
    if (items.length === 0) return [];
    const deviceId = await this.deviceId();
    const tables = [...new Set(items.map((i) => i.table))];
    const tx = this.db.transaction([...tables, 'outbox', 'meta', 'active_draft'], 'readwrite');
    // Finishing a workout: the draft disappears in the same transaction the session is stored in,
    // so a crash can neither lose the workout nor store it twice.
    if (opts.deleteDraft) await tx.objectStore('active_draft').delete(opts.deleteDraft);
    const out: TableRows[TableName][] = [];
    for (const { table, data } of items) {
      const stamp = await this.stamp(tx.objectStore('meta'));
      const existing = data.id ? ((await tx.objectStore(table).get(data.id)) as TableRows[TableName] | undefined) : undefined;
      const record = {
        ...existing, ...data, id: data.id ?? this.ctx.uuid(), owner_id: this.ctx.ownerId,
        created_at: existing?.created_at ?? data.created_at ?? stamp.iso, updated_at: stamp.iso, device_id: deviceId, client_seq: stamp.seq,
        mutation_id: this.ctx.uuid(), revision: existing?.revision ?? 0, server_updated_at: existing?.server_updated_at ?? stamp.iso, deleted_at: existing?.deleted_at ?? null,
      } as TableRows[TableName];
      await tx.objectStore(table).put(record as never);
      await tx.objectStore('outbox').add(this.outboxEntry(table, record, stamp.iso));
      out.push(record);
    }
    await tx.done;
    tables.forEach((t) => this.emit(t));
    if (opts.deleteDraft) this.draftListeners.forEach((l) => l());
    return out;
  }

  // --- Progress photo files: local only, uploaded separately to private storage (ILP-08-03). ---
  async savePhotoBlob(entry: PhotoBlobEntry): Promise<void> {
    await this.db.put('photo_blobs', entry);
    this.draftListeners.forEach((l) => l());
  }

  async getPhotoBlob(id: string): Promise<PhotoBlobEntry | undefined> {
    return this.db.get('photo_blobs', id);
  }

  async listPhotoBlobs(): Promise<PhotoBlobEntry[]> {
    return this.db.getAll('photo_blobs');
  }

  async deletePhotoBlob(id: string): Promise<void> {
    await this.db.delete('photo_blobs', id);
    this.draftListeners.forEach((l) => l());
  }

  // --- Active workout draft: local only, never put in the outbox (spec 4.32, 9.19). ---
  private draftListeners = new Set<() => void>();

  subscribeDraft(l: () => void): () => void {
    this.draftListeners.add(l);
    return () => this.draftListeners.delete(l);
  }

  async getDraft<T>(key: string): Promise<T | undefined> {
    return (await this.db.get('active_draft', key))?.data as T | undefined;
  }

  async saveDraft(key: string, kind: string, data: unknown): Promise<void> {
    await this.db.put('active_draft', { id: key, kind, data, updated_at: new Date(this.ctx.now()).toISOString() });
    this.draftListeners.forEach((l) => l());
  }

  async deleteDraft(key: string): Promise<void> {
    await this.db.delete('active_draft', key);
    this.draftListeners.forEach((l) => l());
  }

  /** Deletion is a tombstone so it propagates and cannot be resurrected by an older write. */
  async remove<T extends TableName>(table: T, id: string): Promise<void> {
    const deviceId = await this.deviceId();
    const tx = this.db.transaction([table, 'outbox', 'meta'], 'readwrite');
    const existing = (await tx.objectStore(table).get(id)) as TableRows[T] | undefined;
    if (!existing || existing.deleted_at) {
      await tx.done;
      return;
    }
    const stamp = await this.stamp(tx.objectStore('meta'));
    const record = { ...existing, deleted_at: stamp.iso, updated_at: stamp.iso, device_id: deviceId, client_seq: stamp.seq, mutation_id: this.ctx.uuid() };
    await tx.objectStore(table).put(record as never);
    await tx.objectStore('outbox').add(this.outboxEntry(table, record, stamp.iso));
    await tx.done;
    this.emit(table);
  }

  /** Applies a server row with LWW; a newer local version (pending upload) is kept. */
  async applyRemote(table: TableName, remote: TableRows[TableName]): Promise<boolean> {
    if (remote.owner_id !== this.ctx.ownerId) return false;
    const tx = this.db.transaction([table, 'meta'], 'readwrite');
    const local = (await tx.objectStore(table).get(remote.id)) as TableRows[TableName] | undefined;
    let applied = false;
    if (!local || isNewer(remote, local)) {
      await tx.objectStore(table).put(remote as never);
      applied = true;
    } else if (local.mutation_id === remote.mutation_id && local.revision !== remote.revision) {
      // Our own write echoed back: adopt the server revision without changing data.
      await tx.objectStore(table).put({ ...local, revision: remote.revision, server_updated_at: remote.server_updated_at } as never);
    }
    // Keep the logical clock ahead of anything seen, so later local edits win over older remote ones.
    const clock = await tx.objectStore('meta').get(META_CLOCK);
    const seen = Date.parse(remote.updated_at);
    if (Number.isFinite(seen) && seen > Number(clock?.value ?? 0)) await tx.objectStore('meta').put({ key: META_CLOCK, value: seen });
    await tx.done;
    if (applied) this.emit(table);
    return applied;
  }

  async pendingCount(): Promise<number> {
    return this.db.count('outbox');
  }

  async rejectedCount(): Promise<number> {
    return this.db.count('rejected');
  }

  async counts(): Promise<Record<TableName, number>> {
    const out = {} as Record<TableName, number>;
    for (const t of SYNC_TABLES) out[t] = (await this.list(t)).length;
    return out;
  }

  async getMeta<T>(key: string): Promise<T | undefined> {
    return (await this.db.get('meta', key))?.value as T | undefined;
  }

  async setMeta(key: string, value: unknown): Promise<void> {
    await this.db.put('meta', { key, value });
  }

  /** Monotonic logical clock: never goes backwards even if the device clock does. */
  private async stamp(meta: { get(k: string): Promise<{ value: unknown } | undefined>; put(v: { key: string; value: unknown }): Promise<unknown> }) {
    const last = Number((await meta.get(META_CLOCK))?.value ?? 0);
    const t = Math.max(this.ctx.now(), last + 1);
    const seq = Number((await meta.get(META_SEQ))?.value ?? 0) + 1;
    await meta.put({ key: META_CLOCK, value: t });
    await meta.put({ key: META_SEQ, value: seq });
    return { iso: new Date(t).toISOString(), seq };
  }

  private outboxEntry(table: TableName, record: TableRows[TableName], at: string): OutboxEntry {
    return { mutation_id: record.mutation_id, table, record_id: record.id, record, created_at: at, attempts: 0, last_error: null };
  }
}
