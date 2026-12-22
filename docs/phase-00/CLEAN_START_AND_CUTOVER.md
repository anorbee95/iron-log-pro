# ILP-00-02 — Clean start and cutover plan

Date: 2026-12-21

## 1. Principles
1. Clean start: the Pro app starts with an empty `pro` schema. No v6 import, no reads from any
   other schema except `auth.uid()` / `auth.users` (FK target) and `storage.objects` (policies).
2. Additive migrations only. Forbidden in `supabase/migrations/*.sql`: `DROP …`, `TRUNCATE`,
   `DELETE FROM`, `ALTER TABLE … DROP …`, `ALTER … RENAME`, `REVOKE` on objects outside `pro`,
   `CREATE`/`ALTER` on objects outside the allowed set, `GRANT … TO anon`.
   Enforced by `scripts/check-migrations.mjs` (`npm run check:migrations`), covered by unit tests
   and part of `npm run verify`. An exception needs an explicit owner approval recorded in the
   migration as `-- ilp:owner-approved-destructive YYYY-MM-DD <reason>` on the same line.
3. Migrations are never executed by the agent against any hosted database. Locally they are run
   only against a disposable PostgreSQL 16 instance with a stub `auth` schema.
4. Wiping the legacy content of the Supabase project is an owner action outside this repository
   (no wipe script is shipped).

## 2. Migration conventions
- Path: `supabase/migrations/YYYYMMDDHHMMSS_<snake_case_name>.sql` (Supabase CLI compatible).
- Each file starts with a header: purpose, tickets, rollback note.
- Idempotent where Postgres allows (`create schema if not exists`, `create table if not exists`).
- RLS enabled in the same migration that creates a table; policies for select / insert /
  update / delete with both `using` and `with check` where applicable.
- Explicit `grant select, insert, update, delete on … to authenticated`; never to `anon`.
- Owner gate: `pro.owner_access(owner_uid uuid primary key)`, no client grants;
  `pro.is_owner()` = `security definer`, `stable`, `set search_path = ''`.
  Every policy: `owner_id = (select auth.uid()) and (select pro.is_owner())`.
- Planned order (Phase 02): `…_pro_schema_and_owner_gate.sql` → `…_pro_core_tables.sql` →
  `…_pro_sync_log_and_rpc.sql` → `…_pro_storage_photos.sql`; later phases add further additive files.

## 3. Cutover
- The new PWA replaces the old hosted app on the owner's chosen domain (owner action).
- Service worker: cache names prefixed `ilp-pro-v<N>`; activation of a new SW is deferred while a
  workout is active. If the old app used a SW on the same origin, the new SW registers on the same
  scope and its first activation deletes caches that do not start with `ilp-pro-` (Phase 01).
- The old app may stop working once its tables are deleted — this is accepted by the owner (D-11).

## 4. Rollback
| Failure | Rollback |
|---|---|
| Bad frontend release | Vercel: promote previous deployment (instant rollback). |
| Bad migration | Migrations are additive → previous frontend still works; fix forward with a new additive migration. |
| Data problem | Restore from the app's own versioned JSON backup (pre-restore backup is created automatically, ILP-02-07). |
| Supabase project lost/paused | Offline data stays on device; resume project in Dashboard; manual sync. |

## 5. Manual export before wiping (owner, optional)
Wiping is irreversible. If anything in the legacy project might still be needed:
- Table Editor → each table → *Export to CSV*, or
- from your own computer: `supabase db dump --data-only -f legacy_data.sql` (Supabase CLI,
  linked to the project) and `supabase db dump -f legacy_schema.sql`.
- Storage: download bucket contents from the Dashboard.
Keep such exports private; they may contain personal data.

## 6. Acceptance criteria — evidence
| Criterion | Evidence |
|---|---|
| Nincs DROP/TRUNCATE | Automated guard `scripts/check-migrations.mjs` + `tests/check-migrations.test.mjs`; no migration files exist yet (Phase 02). |
| Kézi export útmutató elkészült | §5 above and setup guide §2. |
| Az új app nem olvassa a régi naplókat | Schema isolation (`pro` only) enforced by the same guard: any reference to a schema other than `pro`, `auth`, `storage`, `extensions`, `pg_catalog` fails the check. |
