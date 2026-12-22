import { IDBFactory } from 'fake-indexeddb';
import { openOwnerDb, type LocalMigration, LOCAL_MIGRATIONS } from '@/data/local/db';
import { LocalStore } from '@/data/local/store';
import { backoffMs, SyncEngine } from '@/data/sync/engine';
import { compareLww } from '@/data/sync/lww';
import { MemoryRemote } from '@/data/sync/memory-remote';
import { makeStore, OWNER } from '@/test/idb';

const noSchedule = () => () => {};

describe('LWW comparator', () => {
  const k = (updated_at: string, device_id = 'd-a', client_seq = 1) => ({ updated_at, device_id, client_seq });
  it('orders by time, then device id, then sequence', () => {
    expect(compareLww(k('2026-12-21T10:00:01Z'), k('2026-12-21T10:00:00Z'))).toBe(1);
    expect(compareLww(k('2026-12-21T10:00:00Z', 'd-b'), k('2026-12-21T10:00:00Z', 'd-a'))).toBe(1);
    expect(compareLww(k('2026-12-21T10:00:00Z', 'd-a', 2), k('2026-12-21T10:00:00Z', 'd-a', 3))).toBe(-1);
    expect(compareLww(k('2026-12-21T10:00:00.000Z'), k('2026-12-21T10:00:00Z'))).toBe(0);
  });
});

describe('LocalStore', () => {
  it('writes record and outbox atomically and survives reopen', async () => {
    const { store, db } = await makeStore();
    const w = await store.put('weight_entries', { local_date: '2026-12-21', kg: 82.4 });
    expect(await store.pendingCount()).toBe(1);
    db.close();
    const reopened = new LocalStore(await openOwnerDb(OWNER), store.ctx);
    expect(await reopened.get('weight_entries', w.id)).toMatchObject({ kg: 82.4, owner_id: OWNER, deleted_at: null });
    expect(await reopened.pendingCount()).toBe(1);
  });

  it('keeps a monotonic logical clock even if the device clock goes back', async () => {
    const { store, clock } = await makeStore();
    const a = await store.put('weight_entries', { local_date: '2026-12-20', kg: 80 });
    clock.advance(-60_000);
    const b = await store.put('weight_entries', { local_date: '2026-12-21', kg: 81 });
    expect(Date.parse(b.updated_at)).toBeGreaterThan(Date.parse(a.updated_at));
    expect(b.client_seq).toBe(a.client_seq + 1);
  });

  it('deletes with a tombstone that is hidden from lists', async () => {
    const { store } = await makeStore();
    const w = await store.put('weight_entries', { local_date: '2026-12-21', kg: 82 });
    await store.remove('weight_entries', w.id);
    expect(await store.list('weight_entries')).toEqual([]);
    expect((await store.get('weight_entries', w.id))?.deleted_at).not.toBeNull();
    expect(await store.pendingCount()).toBe(2);
  });

  it('partitions data per owner', async () => {
    const { store } = await makeStore();
    await store.put('weight_entries', { local_date: '2026-12-21', kg: 82 });
    const other = new LocalStore(await openOwnerDb('someone-else'), { ...store.ctx, ownerId: 'someone-else' });
    expect(await other.list('weight_entries')).toEqual([]);
  });

  it('upgrades the schema without losing records', async () => {
    const { store, db } = await makeStore();
    const w = await store.put('weight_entries', { local_date: '2026-12-21', kg: 82 });
    db.close();
    const v2: LocalMigration = (d) => { d.createObjectStore('meta_v2_probe' as never, { keyPath: 'key' }); };
    const upgraded = await openOwnerDb(OWNER, [...LOCAL_MIGRATIONS, v2]);
    expect(upgraded.version).toBe(LOCAL_MIGRATIONS.length + 1);
    expect(await upgraded.get('weight_entries', w.id)).toMatchObject({ kg: 82 });
    expect(await upgraded.count('outbox')).toBe(1);
  });

  it('v1 → v2 adds the photo file store and keeps records', async () => {
    await makeStore();
    const v1 = await openOwnerDb('v1-owner', LOCAL_MIGRATIONS.slice(0, 1));
    await v1.put('weight_entries', { id: 'w1', kg: 80 } as never);
    v1.close();
    const v2 = await openOwnerDb('v1-owner');
    expect(v2.version).toBe(2);
    expect([...v2.objectStoreNames]).toContain('photo_blobs');
    expect(await v2.get('weight_entries', 'w1')).toMatchObject({ kg: 80 });
  });
});

describe('SyncEngine', () => {
  it('pushes, empties the outbox and records the last success', async () => {
    const { store } = await makeStore();
    const remote = new MemoryRemote(OWNER);
    const engine = new SyncEngine(store, remote, { schedule: noSchedule });
    await store.put('weight_entries', { local_date: '2026-12-21', kg: 82 });
    await engine.syncNow();
    expect(engine.getStatus()).toMatchObject({ state: 'idle', pending: 0 });
    expect(engine.getStatus().lastSuccessAt).not.toBeNull();
    expect(remote.rows.size).toBe(1);
  });

  it('keeps pending data when offline and retries with backoff', async () => {
    const { store } = await makeStore();
    const remote = new MemoryRemote(OWNER);
    remote.offline = true;
    const scheduled: number[] = [];
    const engine = new SyncEngine(store, remote, { schedule: (_fn, ms) => { scheduled.push(ms); return () => {}; }, random: () => 0.5 });
    await store.put('weight_entries', { local_date: '2026-12-21', kg: 82 });
    await engine.syncNow();
    expect(engine.getStatus()).toMatchObject({ state: 'offline', pending: 1 });
    expect(scheduled).toEqual([2000]);
    remote.offline = false;
    await engine.syncNow();
    expect(engine.getStatus()).toMatchObject({ state: 'idle', pending: 0 });
  });

  it('a lost response followed by a retry does not duplicate (idempotent mutation id)', async () => {
    const { store } = await makeStore();
    const remote = new MemoryRemote(OWNER);
    const engine = new SyncEngine(store, remote, { schedule: noSchedule });
    const w = await store.put('weight_entries', { local_date: '2026-12-21', kg: 82 });
    const [entry] = await store.db.getAll('outbox');
    if (!entry) throw new Error('no outbox entry');
    await remote.push([{ table: entry.table, mutation_id: entry.mutation_id, record: entry.record }]);
    await engine.syncNow();
    expect([...remote.rows.values()].filter((r) => r.id === w.id)).toHaveLength(1);
    expect(remote.log).toHaveLength(1);
    expect(engine.getStatus().pending).toBe(0);
  });

  it('two devices converge with record-level LWW; a tombstone is not resurrected', async () => {
    const remote = new MemoryRemote(OWNER);
    const a = await makeStore({ deviceSuffix: 'a' });
    const engineA = new SyncEngine(a.store, remote, { schedule: noSchedule });
    const w = await a.store.put('weight_entries', { local_date: '2026-12-21', kg: 82 });
    await engineA.syncNow();

    const dbA = a.db;
    const b = await makeStore({ deviceSuffix: 'b', start: Date.parse('2026-12-21T10:05:00Z') });
    const engineB = new SyncEngine(b.store, remote, { schedule: noSchedule });
    await engineB.syncNow();
    expect((await b.store.get('weight_entries', w.id))?.kg).toBe(82);

    await b.store.remove('weight_entries', w.id);
    await engineB.syncNow();

    // Device A edits offline with an OLDER logical time than B's delete, then syncs.
    globalThis.indexedDB = new IDBFactory();
    const storeA = new LocalStore(dbA, a.store.ctx);
    await storeA.put('weight_entries', { id: w.id, local_date: '2026-12-21', kg: 99 });
    const engineA2 = new SyncEngine(storeA, remote, { schedule: noSchedule });
    await engineA2.syncNow();
    expect(remote.rows.get(`weight_entries:${w.id}`)?.deleted_at).not.toBeNull();
    expect((await storeA.get('weight_entries', w.id))?.deleted_at).not.toBeNull();
  });

  it('moves rejected mutations aside without deleting the local record', async () => {
    const { store } = await makeStore();
    const remote = new MemoryRemote('another-owner');
    const engine = new SyncEngine(store, remote, { schedule: noSchedule });
    const w = await store.put('weight_entries', { local_date: '2026-12-21', kg: 82 });
    await engine.syncNow();
    expect(engine.getStatus()).toMatchObject({ pending: 0, rejected: 1 });
    expect(await store.get('weight_entries', w.id)).toBeDefined();
  });

  it('reports local-only mode without a remote', async () => {
    const { store } = await makeStore();
    const engine = new SyncEngine(store, null);
    await store.put('weight_entries', { local_date: '2026-12-21', kg: 82 });
    await engine.syncNow();
    expect(engine.getStatus()).toMatchObject({ state: 'local-only', pending: 1 });
  });

  it('backoff grows and is capped', () => {
    const mid = () => 0.5;
    expect([1, 2, 3, 10, 20].map((n) => backoffMs(n, mid))).toEqual([2000, 4000, 8000, 300000, 300000]);
  });
});
