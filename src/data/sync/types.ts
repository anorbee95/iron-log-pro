import type { TableName, TableRows } from '@/data/schema/types.gen';

export interface PushMutation {
  table: TableName;
  mutation_id: string;
  record: TableRows[TableName];
}

export type PushStatus =
  | 'applied' | 'duplicate' | 'stale'
  | 'rejected_table' | 'rejected_owner' | 'rejected_invalid' | 'rejected_clock' | 'rejected_reference' | 'rejected_rule'
  | 'conflict_unique' | 'error';

export interface PushResult {
  mutation_id: string;
  status: PushStatus;
  revision: number | null;
}

export interface PullRow {
  seq: number;
  table_name: TableName;
  record: TableRows[TableName];
}

/** Private photo file storage (bucket pro-photos). Never public URLs: only short-lived signed URLs. */
export interface PhotoStorage {
  upload(path: string, blob: Blob, contentType: string): Promise<void>;
  remove(path: string): Promise<void>;
  signedUrl(path: string, seconds: number): Promise<string>;
}

/** Server side of sync. Implemented by Supabase RPCs and by an in-memory fake for tests. */
export interface RemoteAdapter {
  push(mutations: PushMutation[]): Promise<PushResult[]>;
  pull(cursor: number, limit: number): Promise<PullRow[]>;
  photos?: PhotoStorage;
}

/** Network unreachable — retry later, data stays local. */
export class OfflineError extends Error {
  override name = 'OfflineError';
}
/** Session expired or not the owner — sync paused until the user signs in again. */
export class AuthRequiredError extends Error {
  override name = 'AuthRequiredError';
}

export const DONE_STATUSES: readonly PushStatus[] = ['applied', 'duplicate', 'stale'];
export const RETRY_STATUSES: readonly PushStatus[] = ['error'];
