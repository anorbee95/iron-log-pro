-- Purpose: Pro schema, single-owner allow-list and owner helpers.
-- Tickets: ILP-02-01, ILP-02-02. Additive and idempotent.
-- After running: insert the owner's auth user id into pro.owner_access (see docs/setup/SETUP_GUIDE_HU.md §4).
-- Rollback: no destructive statements; nothing outside schema pro is changed.

create schema if not exists pro;
grant usage on schema pro to authenticated;

create table if not exists pro.owner_access (
  owner_uid uuid primary key references auth.users (id),
  created_at timestamptz not null default now()
);
-- RLS on, no policies, no grants: clients can neither read nor write the allow-list.
alter table pro.owner_access enable row level security;

create or replace function pro.is_owner() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from pro.owner_access a where a.owner_uid = (select auth.uid()))
$$;
revoke execute on function pro.is_owner() from public;
grant execute on function pro.is_owner() to authenticated;

-- Lets the app confirm after OTP login that the signed-in account is the owner.
create or replace function pro.whoami() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object('uid', (select auth.uid()), 'is_owner', pro.is_owner(), 'server_time', now())
$$;
revoke execute on function pro.whoami() from public;
grant execute on function pro.whoami() to authenticated;
