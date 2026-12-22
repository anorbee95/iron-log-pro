-- Iron Log Pro – READ-ONLY checks for the live project (ILP-11-02). Run in the Supabase SQL Editor
-- after the migrations. Every statement is a SELECT: nothing is created, changed or deleted.
-- Expected results are in the comment above each query. Also executed by tests/db against a
-- disposable database, so the queries and expectations are verified.

-- 1) 36 tables in the pro schema.
select count(*) as pro_tables from information_schema.tables where table_schema = 'pro';

-- 2) Row level security is ON for every pro table → expected: no rows.
select c.relname as table_without_rls
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'pro' and c.relkind = 'r' and not c.relrowsecurity;

-- 3) The anon role has no table privilege in pro → expected: 0.
select count(*) as anon_grants from information_schema.role_table_grants where table_schema = 'pro' and grantee = 'anon';

-- 4) Nobody can DELETE rows directly (deletes are tombstones) → expected: 0.
select count(*) as delete_grants from information_schema.role_table_grants where table_schema = 'pro' and privilege_type = 'DELETE' and grantee in ('anon', 'authenticated');

-- 5) Exactly one owner on the allow-list → expected: 1.
select count(*) as owners from pro.owner_access;

-- 6) The photo bucket exists and is PRIVATE → expected: one row, public = false.
select id, public from storage.buckets where id = 'pro-photos';

-- 7) Owner-only storage policies on the photo bucket → expected: 4 (select, insert, update, delete).
select count(*) as photo_policies from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname like 'pro_photos_%';

-- 8) Sync functions are callable by signed-in users only → expected: 2 rows, anon_can_execute = false.
select p.proname, has_function_privilege('anon', p.oid, 'execute') as anon_can_execute
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'pro' and p.proname in ('sync_push', 'sync_pull') order by 1;
