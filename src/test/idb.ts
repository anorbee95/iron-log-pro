import { IDBFactory } from 'fake-indexeddb';
import { openOwnerDb } from '@/data/local/db';
import { LocalStore } from '@/data/local/store';

let counter = 0;
export const OWNER = '00000000-0000-4000-8000-000000000001';

/** Fresh in-memory IndexedDB per test with a controllable clock and deterministic ids. */
export async function makeStore(opts: { owner?: string; start?: number; deviceSuffix?: string } = {}) {
  globalThis.indexedDB = new IDBFactory();
  let t = opts.start ?? Date.parse('2026-12-21T10:00:00Z');
  const prefix = opts.deviceSuffix ?? 'a';
  const uuid = () => {
    counter++;
    return `00000000-0000-4000-8${prefix.padEnd(3, '0').slice(0, 3)}-${String(counter).padStart(12, '0')}`;
  };
  const owner = opts.owner ?? OWNER;
  const db = await openOwnerDb(owner);
  const clock = { now: () => t, advance: (ms: number) => { t += ms; }, set: (v: number) => { t = v; } };
  const store = new LocalStore(db, { ownerId: owner, now: () => clock.now(), uuid });
  return { store, db, clock, uuid };
}
