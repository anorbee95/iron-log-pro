import { createBackup, previewBackup, restoreBackup } from '@/data/backup/backup';
import { makeStore, OWNER } from '@/test/idb';

async function seeded() {
  const ctx = await makeStore();
  const { store } = ctx;
  const prog = await store.put('programs', { name: 'Upper/Lower', status: 'active', current_version_id: null, scheduling_mode: 'sequence', source: 'template' });
  await store.put('program_versions', { program_id: prog.id, version: 1, configuration: { days: 4 }, note: null });
  const w = await store.put('weight_entries', { local_date: '2026-12-20', kg: 82.4 });
  await store.remove('weight_entries', w.id);
  await store.put('weight_entries', { local_date: '2026-12-21', kg: 82.1 });
  return ctx;
}

describe('backup and restore', () => {
  it('round-trips the exact state, tombstones included', async () => {
    const { store, uuid } = await seeded();
    const env = await createBackup(store, '0.2.0');
    const text = JSON.stringify(env);
    const preview = previewBackup(text, text.length, OWNER);
    expect(preview.ok).toBe(true);
    expect(preview.counts).toMatchObject({ programs: 1, program_versions: 1, weight_entries: 1 });

    const fresh = await makeStore();
    if (!preview.envelope) throw new Error('missing envelope');
    await restoreBackup(fresh.store, preview.envelope, uuid);
    for (const t of ['programs', 'program_versions', 'weight_entries'] as const) {
      expect(await fresh.store.db.getAll(t)).toEqual(await store.db.getAll(t));
    }
    expect(await fresh.store.pendingCount()).toBe(4);
  });

  it.each([
    ['not json', 'Ez nem JSON', /nem érvényes JSON/],
    ['foreign file', JSON.stringify({ hello: 1 }), /nem Iron Log Pro mentés/],
  ])('rejects %s', (_n, text, msg) => {
    const p = previewBackup(text, text.length, OWNER);
    expect(p.ok).toBe(false);
    expect(p.errors.join(' ')).toMatch(msg);
  });

  it('rejects unsupported versions, other owners, broken references and oversize files', async () => {
    const { store } = await seeded();
    const env = await createBackup(store, '0.2.0');
    const v2 = JSON.stringify({ ...env, schemaVersion: 2 });
    expect(previewBackup(v2, v2.length, OWNER).errors.join()).toMatch(/Nem támogatott mentésverzió/);
    const text = JSON.stringify(env);
    expect(previewBackup(text, text.length, 'someone-else').errors.join()).toMatch(/másik fiókhoz/);
    const broken = JSON.stringify({ ...env, records: { ...env.records, programs: [] } });
    expect(previewBackup(broken, broken.length, OWNER).errors.join()).toMatch(/hiányzó hivatkozott rekord/);
    expect(previewBackup(text, 60 * 1024 * 1024, OWNER).errors.join()).toMatch(/túl nagy/);
  });

  it('a failing restore leaves existing data untouched (atomic)', async () => {
    const { store, uuid } = await seeded();
    const before = await store.db.getAll('weight_entries');
    const env = await createBackup(store, '0.2.0');
    const poisoned = { ...env, records: { ...env.records, programs: [{ id: undefined }] } } as typeof env;
    await expect(restoreBackup(store, poisoned, uuid)).rejects.toThrow();
    expect(await store.db.getAll('weight_entries')).toEqual(before);
  });
});
