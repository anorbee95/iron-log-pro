import type { LocalStore } from '@/data/local/store';
import type { PhotoStorage } from '@/data/sync/types';

const META_REMOVED = 'photo_files_removed';

/**
 * Uploads local photo files that are not in private storage yet, frees local copies the user did not
 * ask to keep, and removes the stored file of a deleted photo (ILP-08-03). Best effort: a failure
 * leaves the local file in place and is retried on the next sync. Returns counts for the status.
 */
export async function syncPhotos(store: LocalStore, storage: PhotoStorage): Promise<{ uploaded: number; removed: number; failed: number }> {
  const rows = new Map((await store.listAll('photos')).map((r) => [r.id, r]));
  let uploaded = 0, removed = 0, failed = 0;
  for (const b of await store.listPhotoBlobs()) {
    const row = rows.get(b.id);
    if (!row || row.deleted_at) { await store.deletePhotoBlob(b.id); continue; }
    if (b.uploaded) continue;
    try {
      await storage.upload(b.path, b.blob, row.mime ?? 'image/webp');
      uploaded++;
      if (row.cache_locally) await store.savePhotoBlob({ ...b, uploaded: true });
      else await store.deletePhotoBlob(b.id);
    } catch {
      failed++;
    }
  }
  const done = new Set((await store.getMeta<string[]>(META_REMOVED)) ?? []);
  for (const row of rows.values()) {
    if (!row.deleted_at || !row.storage_path || done.has(row.id)) continue;
    try {
      await storage.remove(row.storage_path);
      done.add(row.id);
      removed++;
    } catch {
      failed++;
    }
  }
  if (removed) await store.setMeta(META_REMOVED, [...done]);
  return { uploaded, removed, failed };
}
