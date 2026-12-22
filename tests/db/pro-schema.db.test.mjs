// @vitest-environment node
// Integration tests against a DISPOSABLE local PostgreSQL (never a hosted project).
// Enabled when ILP_TEST_PG is set, e.g. ILP_TEST_PG=postgresql:///postgres npm run test:db
import { readdirSync, readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const ADMIN_URL = process.env.ILP_TEST_PG;
const MIGRATIONS = readdirSync('supabase/migrations').filter((f) => f.endsWith('.sql')).sort();
const A = randomUUID();
const B = randomUUID();
const DEVICE = 'device-a';

let admin;
let db;
let dbName;

const sql = (f) => readFileSync(f, 'utf8');

async function applyAll(client) {
  await client.query(sql('tests/fixtures/stub_supabase.sql'));
  for (const f of MIGRATIONS) await client.query(sql(`supabase/migrations/${f}`));
}

/** Runs fn as an authenticated user (RLS applies), inside a rolled-back-on-error transaction. */
async function as(uid, fn) {
  await db.query('begin');
  try {
    await db.query('set local role authenticated');
    await db.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
    const result = await fn(db);
    await db.query('commit');
    return result;
  } catch (e) {
    await db.query('rollback');
    throw e;
  }
}

let seq = 0;
function weight(owner, overrides = {}) {
  const now = new Date();
  return {
    id: randomUUID(), owner_id: owner, created_at: now.toISOString(), updated_at: now.toISOString(), device_id: DEVICE,
    client_seq: ++seq, mutation_id: randomUUID(), deleted_at: null, local_date: '2026-12-01', kg: 82.4, ...overrides,
  };
}
const mutation = (table, record) => ({ table, mutation_id: record.mutation_id, record });
const push = (uid, muts) => as(uid, (c) => c.query('select pro.sync_push($1::jsonb) as r', [JSON.stringify(muts)]).then((r) => r.rows[0].r));
const statuses = (res) => res.map((x) => x.status);
const budapestToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Budapest' }).format(new Date());

describe.skipIf(!ADMIN_URL)('pro schema on disposable PostgreSQL', () => {
  beforeAll(async () => {
    admin = new pg.Client({ connectionString: ADMIN_URL });
    await admin.connect();
    dbName = `ilp_test_${Date.now()}`;
    await admin.query(`create database ${dbName}`);
    const dbUrl = new URL(ADMIN_URL);
    dbUrl.pathname = `/${dbName}`;
    db = new pg.Client({ connectionString: dbUrl.toString() });
    await db.connect();
    await applyAll(db);
    await db.query('insert into auth.users (id, email) values ($1, $2), ($3, $4)', [A, 'owner@example.test', B, 'other@example.test']);
    await db.query('insert into pro.owner_access (owner_uid) values ($1)', [A]);
  });

  afterAll(async () => {
    await db?.end();
    if (admin) {
      await admin.query(`drop database if exists ${dbName}`);
      await admin.end();
    }
  });

  it('live read-only check script: every statement is a SELECT and all expectations hold', async () => {
    const file = sql('supabase/checks/live_readonly_checks.sql');
    const statements = file.split(';').map((x) => x.replace(/--.*$/gm, '').trim()).filter(Boolean);
    expect(statements.every((x) => /^select\b/i.test(x))).toBe(true);
    const r = [];
    for (const st of statements) r.push((await db.query(st)).rows);
    expect(r[0][0].pro_tables).toBe('36');
    expect(r[1]).toEqual([]);
    expect(r[2][0].anon_grants).toBe('0');
    expect(r[3][0].delete_grants).toBe('0');
    expect(r[4][0].owners).toBe('1');
    expect(r[5]).toEqual([{ id: 'pro-photos', public: false }]);
    expect(r[6][0].photo_policies).toBe('4');
    expect(r[7]).toEqual([{ proname: 'sync_pull', anon_can_execute: false }, { proname: 'sync_push', anon_can_execute: false }]);
  });

  it('migrations are repeatable (second run is a no-op)', async () => {
    await expect(applyAll(db)).resolves.toBeUndefined();
    const { rows } = await db.query("select count(*)::int as n from information_schema.tables where table_schema = 'pro'");
    expect(rows[0].n).toBe(36);
  });

  it('applies a mutation once; a replay is a duplicate and changes nothing', async () => {
    const rec = weight(A);
    expect(statuses(await push(A, [mutation('weight_entries', rec)]))).toEqual(['applied']);
    expect(statuses(await push(A, [mutation('weight_entries', rec)]))).toEqual(['duplicate']);
    const { rows } = await db.query('select count(*)::int as n, max(revision) as rev from pro.weight_entries where id = $1', [rec.id]);
    expect(rows[0]).toEqual({ n: 1, rev: '1' });
  });

  it('record-level LWW: an older edit never overwrites a newer one', async () => {
    const base = weight(A, { local_date: '2026-12-02' });
    await push(A, [mutation('weight_entries', base)]);
    const newer = { ...base, kg: 81.0, updated_at: new Date(Date.parse(base.updated_at) + 60_000).toISOString(), client_seq: ++seq, mutation_id: randomUUID() };
    const older = { ...base, kg: 90.0, updated_at: new Date(Date.parse(base.updated_at) + 30_000).toISOString(), client_seq: ++seq, mutation_id: randomUUID() };
    expect(statuses(await push(A, [mutation('weight_entries', newer), mutation('weight_entries', older)]))).toEqual(['applied', 'stale']);
    const { rows } = await db.query('select kg from pro.weight_entries where id = $1', [base.id]);
    expect(Number(rows[0].kg)).toBe(81);
  });

  it('a delayed older create cannot resurrect a newer tombstone', async () => {
    const rec = weight(A, { local_date: '2026-12-03' });
    const tomb = { ...rec, deleted_at: new Date(Date.parse(rec.updated_at) + 5000).toISOString(), updated_at: new Date(Date.parse(rec.updated_at) + 5000).toISOString(), client_seq: ++seq, mutation_id: randomUUID() };
    expect(statuses(await push(A, [mutation('weight_entries', tomb), mutation('weight_entries', rec)]))).toEqual(['applied', 'stale']);
    const { rows } = await db.query('select deleted_at from pro.weight_entries where id = $1', [rec.id]);
    expect(rows[0].deleted_at).not.toBeNull();
  });

  it('pull returns changes after the cursor in server sequence order', async () => {
    await db.query("update pro.change_log set changed_at = changed_at - interval '1 minute'");
    const rows = await as(A, (c) => c.query('select seq, table_name, record from pro.sync_pull(0, 1000)').then((r) => r.rows));
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.record.owner_id === A)).toBe(true);
    const seqs = rows.map((r) => Number(r.seq));
    expect(seqs).toEqual([...seqs].sort((x, y) => x - y));
    const after = await as(A, (c) => c.query('select seq from pro.sync_pull($1, 1000)', [seqs.at(-1)]).then((r) => r.rows));
    expect(after).toEqual([]);
  });

  it('pull holds back changes from transactions younger than 3 seconds', async () => {
    await push(A, [mutation('weight_entries', weight(A, { local_date: '2026-12-04' }))]);
    const rows = await as(A, (c) => c.query("select record from pro.sync_pull(0, 1000) where record->>'local_date' = '2026-12-04'").then((r) => r.rows));
    expect(rows).toEqual([]);
  });

  it('a non-owner account sees nothing and cannot sync', async () => {
    const visible = await as(B, (c) => c.query('select count(*)::int as n from pro.weight_entries').then((r) => r.rows[0].n));
    expect(visible).toBe(0);
    await expect(push(B, [mutation('weight_entries', weight(B))])).rejects.toThrow(/not_owner/);
    await expect(as(B, (c) => c.query('select * from pro.owner_access'))).rejects.toThrow(/permission denied/);
  });

  it('even a second allow-listed account cannot read or overwrite the first owner’s rows', async () => {
    await db.query('insert into pro.owner_access (owner_uid) values ($1)', [B]);
    try {
      const n = await as(B, (c) => c.query('select count(*)::int as n from pro.weight_entries').then((r) => r.rows[0].n));
      expect(n).toBe(0);
      expect(statuses(await push(B, [mutation('weight_entries', weight(A))]))).toEqual(['rejected_owner']);
      const victim = weight(A, { local_date: '2026-12-05' });
      await push(A, [mutation('weight_entries', victim)]);
      const hijack = { ...victim, owner_id: B, kg: 1, updated_at: new Date(Date.now() + 1000).toISOString(), mutation_id: randomUUID(), client_seq: ++seq };
      const [res] = await push(B, [mutation('weight_entries', hijack)]);
      expect(res.status).not.toBe('applied');
      const { rows } = await db.query('select owner_id, kg from pro.weight_entries where id = $1', [victim.id]);
      expect(rows[0].owner_id).toBe(A);
      expect(Number(rows[0].kg)).toBe(82.4);
    } finally {
      await db.query('reset role');
      await db.query('delete from pro.owner_access where owner_uid = $1', [B]);
    }
  });

  it('RLS blocks direct writes with a foreign owner id and there is no delete grant', async () => {
    const rec = weight(B, { local_date: '2026-12-06' });
    await expect(as(A, (c) => c.query(
      'insert into pro.weight_entries select * from jsonb_populate_record(null::pro.weight_entries, $1)', [JSON.stringify(rec)],
    ))).rejects.toThrow(/row-level security/);
    await expect(as(A, (c) => c.query('delete from pro.weight_entries'))).rejects.toThrow(/permission denied/);
  });

  it('rejects client timestamps far in the future (clock-skew policy)', async () => {
    const rec = weight(A, { local_date: '2026-12-07', updated_at: new Date(Date.now() + 3_600_000).toISOString() });
    expect(statuses(await push(A, [mutation('weight_entries', rec)]))).toEqual(['rejected_clock']);
  });

  it('enforces constraints and the one-active-program rule', async () => {
    const bad = weight(A, { local_date: '2026-12-08', kg: -3 });
    expect(statuses(await push(A, [mutation('weight_entries', bad)]))).toEqual(['rejected_invalid']);
    const prog = (name) => ({ ...weight(A), local_date: undefined, kg: undefined, name, status: 'active', current_version_id: null, scheduling_mode: 'sequence', source: 'manual' });
    const clean = (r) => Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined));
    expect(statuses(await push(A, [mutation('programs', clean(prog('Upper/Lower'))), mutation('programs', clean(prog('Másik')))]))).toEqual(['applied', 'conflict_unique']);
  });

  it('owner-scoped foreign keys reject references to another owner’s rows', async () => {
    const foreignProgram = randomUUID();
    await db.query(`insert into pro.programs (id, owner_id, created_at, updated_at, device_id, client_seq, mutation_id, name, status, scheduling_mode)
      values ($1, $2, now(), now(), 'x', 1, gen_random_uuid(), 'B program', 'draft', 'sequence')`, [foreignProgram, B]);
    const version = { ...weight(A), program_id: foreignProgram, version: 1, configuration: {}, note: null };
    delete version.local_date; delete version.kg;
    expect(statuses(await push(A, [mutation('program_versions', version)]))).toEqual(['rejected_reference']);
  });

  it('round-trips arrays and JSON through the generic upsert', async () => {
    const ex = { ...weight(A), name_hu: 'Saját evezés', primary_muscle: 'lats', secondary_muscles: ['biceps', 'rear_delts'], pattern: 'row',
      equipment_requirements: ['dumbbell_handle'], difficulty: 2, load_mode: 'external', unilateral: true, instructions: null, common_errors: null,
      image_ref: null, video_url: null, variant_group: null, based_on_ref: null };
    delete ex.local_date; delete ex.kg;
    expect(statuses(await push(A, [mutation('exercises', ex)]))).toEqual(['applied']);
    const { rows } = await db.query('select secondary_muscles from pro.exercises where id = $1', [ex.id]);
    expect(rows[0].secondary_muscles).toEqual(['biceps', 'rear_delts']);
  });

  it('migration 7: weight milestones as JSON, break category checked (illness/vacation/other)', async () => {
    const base = () => { const r = weight(A); delete r.local_date; delete r.kg; return r; };
    const ok = { ...base(), start_date: '2026-12-01', end_date: '2026-12-05', reason: 'Síelés', kind: 'vacation' };
    const bad = { ...base(), start_date: '2026-12-01', end_date: null, reason: null, kind: 'injury' };
    expect(statuses(await push(A, [mutation('interruptions', ok), mutation('interruptions', bad)]))).toEqual(['applied', 'rejected_invalid']);
    const profile = { ...base(), weight_milestones: [{ id: 'm1', label: 'Első', kg: 80, date: null }], avoid_patterns: [], timezone: 'Europe/Budapest' };
    expect(statuses(await push(A, [mutation('profiles', profile)]))).toEqual(['applied']);
    const { rows } = await db.query('select weight_milestones from pro.profiles where id = $1', [profile.id]);
    expect(rows[0].weight_milestones).toEqual([{ id: 'm1', label: 'Első', kg: 80, date: null }]);
  });

  it('allows same-day session corrections and rejects backdated or past-day writes', async () => {
    const today = budapestToday();
    const base = { ...weight(A), plan_version_id: null, day_id: null, occurrence_id: null, snapshot: {}, timezone: 'Europe/Budapest',
      started_at: new Date().toISOString(), finished_at: null, paused_seconds: 0, state: 'spontaneous', bodyweight_kg: null, notes: null };
    delete base.kg;
    expect(statuses(await push(A, [mutation('sessions', { ...base, local_date: today })]))).toEqual(['applied']);
    const backdated = { ...base, id: randomUUID(), mutation_id: randomUUID(), local_date: '2026-01-05' };
    expect(statuses(await push(A, [mutation('sessions', backdated)]))).toEqual(['rejected_rule']);
  });

  it('creates the private photo bucket with four owner policies', async () => {
    const { rows } = await db.query("select public from storage.buckets where id = 'pro-photos'");
    expect(rows[0].public).toBe(false);
    const p = await db.query("select count(*)::int as n from pg_policies where schemaname = 'storage' and policyname like 'pro_photos_owner_%'");
    expect(p.rows[0].n).toBe(4);
  });
});
