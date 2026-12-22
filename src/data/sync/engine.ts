import type { LocalStore } from '@/data/local/store';
import { AuthRequiredError, DONE_STATUSES, OfflineError, RETRY_STATUSES, type RemoteAdapter } from '@/data/sync/types';

export type SyncState = 'local-only' | 'idle' | 'syncing' | 'offline' | 'error' | 'auth-required';

export interface SyncStatus {
  state: SyncState;
  pending: number;
  rejected: number;
  lastSuccessAt: string | null;
  lastError: string | null;
  nextRetryAt: string | null;
}

export interface SyncEngineOptions {
  batchSize?: number;
  pullLimit?: number;
  now?: () => number;
  /** Injected so tests control time; defaults to setTimeout. */
  schedule?: (fn: () => void, ms: number) => () => void;
  random?: () => number;
}

const META_CURSOR = 'sync_cursor';
const META_LAST_SUCCESS = 'sync_last_success';

/** Exponential backoff with jitter: 2s, 4s, 8s … capped at 5 min. */
export function backoffMs(attempt: number, random: () => number = Math.random): number {
  const base = Math.min(300_000, 2_000 * 2 ** Math.max(0, attempt - 1));
  return Math.round(base * (0.75 + random() * 0.5));
}

/**
 * Push outbox → pull changes. Single-flight; never drops local data: rejected mutations move to the
 * `rejected` store (the record stays on the device), transient failures stay in the outbox.
 */
export class SyncEngine {
  private status: SyncStatus = { state: 'idle', pending: 0, rejected: 0, lastSuccessAt: null, lastError: null, nextRetryAt: null };
  private listeners = new Set<(s: SyncStatus) => void>();
  private running: Promise<void> | null = null;
  private disposed = false;
  private failures = 0;
  private cancelRetry: (() => void) | null = null;
  private readonly opts: Required<SyncEngineOptions>;

  constructor(private readonly store: LocalStore, private readonly remote: RemoteAdapter | null, opts: SyncEngineOptions = {}) {
    this.opts = {
      batchSize: opts.batchSize ?? 100,
      pullLimit: opts.pullLimit ?? 500,
      now: opts.now ?? Date.now,
      schedule: opts.schedule ?? ((fn, ms) => { const id = setTimeout(fn, ms); return () => clearTimeout(id); }),
      random: opts.random ?? Math.random,
    };
    if (!remote) this.status.state = 'local-only';
  }

  getStatus(): SyncStatus {
    return this.status;
  }

  subscribe(l: (s: SyncStatus) => void): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }

  dispose(): void {
    this.disposed = true;
    this.cancelRetry?.();
    this.cancelRetry = null;
  }

  async refreshCounts(): Promise<void> {
    if (this.disposed) return;
    try {
      const [pending, rejected, last] = await Promise.all([this.store.pendingCount(), this.store.rejectedCount(), this.store.getMeta<string>(META_LAST_SUCCESS)]);
      if (this.disposed) return;
      this.set({ pending, rejected, lastSuccessAt: last ?? this.status.lastSuccessAt });
    } catch {
      // The owner database can be closed or deleted during logout.
    }
  }

  /** Runs one sync cycle (or joins the running one). */
  syncNow(): Promise<void> {
    if (this.disposed) return Promise.resolve();
    if (!this.remote) return this.refreshCounts();
    if (this.running) return this.running;
    this.cancelRetry?.();
    this.cancelRetry = null;
    this.running = this.cycle(this.remote).finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async cycle(remote: RemoteAdapter): Promise<void> {
    if (this.disposed) return;
    this.set({ state: 'syncing', nextRetryAt: null });
    try {
      await this.pushAll(remote);
      await this.pullAll(remote);
      const at = new Date(this.opts.now()).toISOString();
      await this.store.setMeta(META_LAST_SUCCESS, at);
      this.failures = 0;
      this.set({ state: 'idle', lastError: null, lastSuccessAt: at });
    } catch (e) {
      if (e instanceof AuthRequiredError) {
        this.set({ state: 'auth-required', lastError: e.message });
      } else if (!this.disposed) {
        this.failures++;
        const delay = backoffMs(this.failures, this.opts.random);
        this.set({ state: e instanceof OfflineError || e instanceof TypeError ? 'offline' : 'error', lastError: e instanceof Error ? e.message : String(e), nextRetryAt: new Date(this.opts.now() + delay).toISOString() });
        this.cancelRetry = this.opts.schedule(() => void this.syncNow(), delay);
      }
    } finally {
      if (!this.disposed) await this.refreshCounts();
    }
  }

  private async pushAll(remote: RemoteAdapter): Promise<void> {
    for (;;) {
      const batch = await this.store.db.getAll('outbox', undefined, this.opts.batchSize);
      if (batch.length === 0) return;
      const results = await remote.push(batch.map((m) => ({ table: m.table, mutation_id: m.mutation_id, record: m.record })));
      const byId = new Map(results.map((r) => [r.mutation_id, r]));
      const tx = this.store.db.transaction(['outbox', 'rejected'], 'readwrite');
      let retryLater = false;
      for (const entry of batch) {
        const r = byId.get(entry.mutation_id);
        if (!r || RETRY_STATUSES.includes(r.status)) {
          retryLater = true;
          await tx.objectStore('outbox').put({ ...entry, attempts: entry.attempts + 1, last_error: r?.status ?? 'missing_result' });
        } else if (DONE_STATUSES.includes(r.status)) {
          await tx.objectStore('outbox').delete(entry.seq as number);
        } else {
          const rest = { mutation_id: entry.mutation_id, table: entry.table, record_id: entry.record_id, record: entry.record, created_at: entry.created_at, attempts: entry.attempts, last_error: entry.last_error };
          await tx.objectStore('rejected').put({ ...rest, status: r.status, rejected_at: new Date(this.opts.now()).toISOString() });
          await tx.objectStore('outbox').delete(entry.seq as number);
        }
      }
      await tx.done;
      if (retryLater) throw new Error('push_partially_failed');
      if (batch.length < this.opts.batchSize) return;
    }
  }

  private async pullAll(remote: RemoteAdapter): Promise<void> {
    let cursor = (await this.store.getMeta<number>(META_CURSOR)) ?? 0;
    for (;;) {
      const rows = await remote.pull(cursor, this.opts.pullLimit);
      for (const row of rows) {
        await this.store.applyRemote(row.table_name, row.record);
        cursor = Math.max(cursor, row.seq);
      }
      await this.store.setMeta(META_CURSOR, cursor);
      if (rows.length < this.opts.pullLimit) return;
    }
  }

  private set(patch: Partial<SyncStatus>) {
    this.status = { ...this.status, ...patch, ...(this.remote ? {} : { state: 'local-only' as const }) };
    this.listeners.forEach((l) => l(this.status));
  }
}
