import { deleteDB, openDB, type DBSchema, type IDBPDatabase, type IDBPTransaction, type StoreNames } from 'idb';
import { SYNC_TABLES, type TableName, type TableRows } from '@/data/schema/types.gen';

export interface OutboxEntry {
  seq?: number;
  mutation_id: string;
  table: TableName;
  record_id: string;
  record: TableRows[TableName];
  created_at: string;
  attempts: number;
  last_error: string | null;
}

export interface RejectedEntry extends Omit<OutboxEntry, 'seq'> {
  status: string;
  rejected_at: string;
}

export interface MetaEntry {
  key: string;
  value: unknown;
}

/** Local copy of a progress photo file (never synced through the outbox; uploaded to private storage). */
export interface PhotoBlobEntry {
  id: string;
  blob: Blob;
  path: string;
  uploaded: boolean;
}

export interface DraftEntry {
  id: string;
  kind: string;
  data: unknown;
  updated_at: string;
}

type TableStores = { [T in TableName]: { key: string; value: TableRows[T] } };

export interface ProDb extends DBSchema, TableStores {
  outbox: { key: number; value: OutboxEntry; indexes: { by_mutation: string; by_record: [string, string] } };
  rejected: { key: string; value: RejectedEntry };
  meta: { key: string; value: MetaEntry };
  active_draft: { key: string; value: DraftEntry };
  photo_blobs: { key: string; value: PhotoBlobEntry };
}

export type ProDatabase = IDBPDatabase<ProDb>;
export type AnyStore = StoreNames<ProDb>;
type UpgradeTx = IDBPTransaction<ProDb, AnyStore[], 'versionchange'>;

/** Ordered schema migrations. Index i upgrades version i → i+1. Never edit a released step; append. */
export type LocalMigration = (db: IDBPDatabase<ProDb>, tx: UpgradeTx) => void;

export const LOCAL_MIGRATIONS: readonly LocalMigration[] = [
  // v1: one store per synced table + sync bookkeeping + active workout draft.
  (db) => {
    for (const t of SYNC_TABLES) db.createObjectStore(t, { keyPath: 'id' });
    const outbox = db.createObjectStore('outbox', { keyPath: 'seq', autoIncrement: true });
    outbox.createIndex('by_mutation', 'mutation_id', { unique: true });
    outbox.createIndex('by_record', ['table', 'record_id']);
    db.createObjectStore('rejected', { keyPath: 'mutation_id' });
    db.createObjectStore('meta', { keyPath: 'key' });
    db.createObjectStore('active_draft', { keyPath: 'id' });
  },
  // v2: local progress-photo files (ILP-08-03).
  (db) => {
    db.createObjectStore('photo_blobs', { keyPath: 'id' });
  },
];

/** Owner-partitioned database: data of different accounts never share a database. */
export const dbNameFor = (ownerKey: string) => `ilp-pro:${ownerKey}`;

export async function openOwnerDb(ownerKey: string, migrations: readonly LocalMigration[] = LOCAL_MIGRATIONS): Promise<ProDatabase> {
  const handle: { connection: ProDatabase | null } = { connection: null };
  const opening = openDB<ProDb>(dbNameFor(ownerKey), migrations.length, {
    upgrade(db, oldVersion, _newVersion, tx) {
      for (let v = oldVersion; v < migrations.length; v++) migrations[v]?.(db, tx);
    },
    blocking() {
      // A newer app version in another tab wants to upgrade: release the connection.
      // The page reload is handled by the update prompt.
      handle.connection?.close();
    },
  });
  handle.connection = await opening;
  return handle.connection;
}

export async function deleteOwnerDb(ownerKey: string): Promise<void> {
  await deleteDB(dbNameFor(ownerKey));
}
