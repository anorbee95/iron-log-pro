import { z } from 'zod';
import type { LocalStore } from '@/data/local/store';
import { SYNC_TABLES, TABLE_REFS, type TableName, type TableRows } from '@/data/schema/types.gen';

export const BACKUP_FORMAT = 'iron-log-pro-backup';
export const BACKUP_SCHEMA_VERSION = 1;
export const MAX_BACKUP_BYTES = 50 * 1024 * 1024;

const uuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
const isoTs = z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'invalid timestamp');

const recordMeta = z.object({
  id: uuid,
  owner_id: z.string().min(1),
  created_at: isoTs,
  updated_at: isoTs,
  device_id: z.string().min(1).max(64),
  client_seq: z.number().int().nonnegative(),
  mutation_id: uuid,
  revision: z.number().int().nonnegative(),
  server_updated_at: isoTs,
  deleted_at: isoTs.nullable(),
}).passthrough();

const envelopeSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  schemaVersion: z.number().int(),
  appVersion: z.string(),
  exportedAt: isoTs,
  ownerId: z.string().min(1),
  records: z.record(z.string(), z.array(z.unknown())),
  photoManifest: z.array(z.object({ id: uuid, storage_path: z.string().nullable(), size_bytes: z.number().nullable() })),
});

export type BackupEnvelope = z.infer<typeof envelopeSchema>;

export interface BackupPreview {
  ok: boolean;
  errors: string[];
  counts: Partial<Record<TableName, number>>;
  envelope?: BackupEnvelope;
}

/** Full export of all synced tables, tombstones included, so a restore reproduces the exact state. */
export async function createBackup(store: LocalStore, appVersion: string, now = () => new Date()): Promise<BackupEnvelope> {
  const records: Record<string, unknown[]> = {};
  for (const t of SYNC_TABLES) records[t] = await store.db.getAll(t);
  const photos = (records.photos ?? []) as TableRows['photos'][];
  return {
    format: BACKUP_FORMAT,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    appVersion,
    exportedAt: now().toISOString(),
    ownerId: store.ctx.ownerId,
    records,
    photoManifest: photos.map((p) => ({ id: p.id, storage_path: p.storage_path, size_bytes: p.size_bytes })),
  };
}

export const backupFileName = (env: BackupEnvelope) => `iron-log-pro-mentes-${env.exportedAt.slice(0, 19).replace(/[:T]/g, '-')}.json`;

/** Parses and fully validates a backup without touching local data. */
export function previewBackup(text: string, sizeBytes: number, currentOwnerId: string): BackupPreview {
  const errors: string[] = [];
  if (sizeBytes > MAX_BACKUP_BYTES) return { ok: false, errors: ['A fájl túl nagy (legfeljebb 50 MB).'], counts: {} };
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, errors: ['A fájl nem érvényes JSON.'], counts: {} };
  }
  const parsed = envelopeSchema.safeParse(json);
  if (!parsed.success) return { ok: false, errors: ['Ez nem Iron Log Pro mentés, vagy sérült a fájl.'], counts: {} };
  const env = parsed.data;
  if (env.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    return { ok: false, errors: [`Nem támogatott mentésverzió (${env.schemaVersion}). Ez az alkalmazás a(z) ${BACKUP_SCHEMA_VERSION}. verziót tudja visszaállítani.`], counts: {} };
  }
  if (env.ownerId !== currentOwnerId) errors.push('A mentés egy másik fiókhoz tartozik.');

  const counts: Partial<Record<TableName, number>> = {};
  const ids = new Map<TableName, Set<string>>();
  for (const key of Object.keys(env.records)) {
    if (!(SYNC_TABLES as readonly string[]).includes(key)) errors.push(`Ismeretlen adattábla a mentésben: ${key}.`);
  }
  for (const t of SYNC_TABLES) {
    const rows = env.records[t] ?? [];
    const set = new Set<string>();
    rows.forEach((row, i) => {
      const r = recordMeta.safeParse(row);
      if (!r.success) {
        errors.push(`${t} #${i + 1}: hiányzó vagy hibás mező.`);
        return;
      }
      if (r.data.owner_id !== env.ownerId) errors.push(`${t} #${i + 1}: a rekord tulajdonosa eltér.`);
      if (set.has(r.data.id)) errors.push(`${t}: ismétlődő azonosító.`);
      set.add(r.data.id);
    });
    ids.set(t, set);
    counts[t] = rows.filter((r) => (r as { deleted_at?: unknown }).deleted_at === null).length;
  }
  for (const t of SYNC_TABLES) {
    for (const [col, parent] of Object.entries(TABLE_REFS[t])) {
      for (const row of (env.records[t] ?? []) as Record<string, unknown>[]) {
        const ref = row[col];
        if (typeof ref === 'string' && !ids.get(parent as TableName)?.has(ref)) {
          errors.push(`${t}.${col}: hiányzó hivatkozott rekord (${parent}).`);
          break;
        }
      }
    }
  }
  return { ok: errors.length === 0, errors: errors.slice(0, 20), counts, envelope: env };
}

/**
 * Atomically replaces local data with the backup in ONE IndexedDB transaction (all or nothing).
 * Restored records keep their original sync metadata and are queued for upload: the server takes
 * whatever it is missing, and never loses a newer change made on another device (LWW).
 */
export async function restoreBackup(store: LocalStore, env: BackupEnvelope, uuid: () => string): Promise<void> {
  const tables = [...SYNC_TABLES];
  const tx = store.db.transaction([...tables, 'outbox'], 'readwrite');
  try {
    for (const t of tables) {
      const os = tx.objectStore(t);
      await os.clear();
      for (const row of (env.records[t] ?? []) as TableRows[TableName][]) {
        await os.put(row as never);
        await tx.objectStore('outbox').add({
          mutation_id: uuid(), table: t, record_id: row.id, record: row, created_at: new Date().toISOString(), attempts: 0, last_error: null,
        });
      }
    }
    await tx.done;
  } catch (e) {
    try {
      tx.abort();
    } catch {
      // already aborted by the failing request
    }
    await tx.done.catch(() => undefined);
    throw e;
  }
}
