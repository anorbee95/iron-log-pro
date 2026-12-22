-- Pro schema and owner gate
create schema if not exists pro;
create table if not exists pro.owner_access (owner_uid uuid primary key references auth.users (id) on delete cascade);
alter table pro.owner_access enable row level security;
create or replace function pro.is_owner() returns boolean
  language sql stable security definer set search_path = ''
  as $$ select exists (select 1 from pro.owner_access where owner_uid = (select auth.uid())) $$;
create table if not exists pro.weight_entries (
  id uuid primary key,
  owner_id uuid not null references auth.users (id),
  local_date date not null,
  kg numeric(5,2) not null check (kg > 0)
);
create unique index if not exists weight_entries_owner_date on pro.weight_entries (owner_id, local_date);
alter table pro.weight_entries enable row level security;
create policy "owner select" on pro.weight_entries for select to authenticated
  using (owner_id = (select auth.uid()) and (select pro.is_owner()));
grant select, insert, update, delete on pro.weight_entries to authenticated;
insert into storage.buckets (id, name, public) values ('pro-photos', 'pro-photos', false);
create policy "owner photos read" on storage.objects for select to authenticated
  using (bucket_id = 'pro-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
