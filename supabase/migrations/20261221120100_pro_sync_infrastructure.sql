-- Purpose: sync infrastructure — server change log (monotonic cursor), applied-mutation registry
-- (idempotency), server metadata trigger, record-level LWW comparator and same-day session guard.
-- Tickets: ILP-02-01, ILP-02-05. Additive and idempotent.
-- Rollback: no destructive statements.

create table if not exists pro.change_log (
  seq bigint generated always as identity primary key,
  owner_id uuid not null references auth.users (id),
  table_name text not null,
  record_id uuid not null,
  record jsonb not null,
  changed_at timestamptz not null default now()
);
create index if not exists change_log_owner_seq_idx on pro.change_log (owner_id, seq);
alter table pro.change_log enable row level security;
grant select on pro.change_log to authenticated;

create table if not exists pro.sync_mutations (
  mutation_id uuid primary key,
  owner_id uuid not null references auth.users (id),
  table_name text not null,
  record_id uuid not null,
  status text not null,
  received_at timestamptz not null default now(),
  constraint sync_mutations_status_enum check (status in ('applied', 'stale'))
);
create index if not exists sync_mutations_owner_idx on pro.sync_mutations (owner_id, received_at);
alter table pro.sync_mutations enable row level security;
grant select, insert on pro.sync_mutations to authenticated;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'pro' and tablename = 'change_log' and policyname = 'change_log_owner_select') then
    create policy change_log_owner_select on pro.change_log for select to authenticated
      using (owner_id = (select auth.uid()) and (select pro.is_owner()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'pro' and tablename = 'sync_mutations' and policyname = 'sync_mutations_owner_select') then
    create policy sync_mutations_owner_select on pro.sync_mutations for select to authenticated
      using (owner_id = (select auth.uid()) and (select pro.is_owner()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'pro' and tablename = 'sync_mutations' and policyname = 'sync_mutations_owner_insert') then
    create policy sync_mutations_owner_insert on pro.sync_mutations for insert to authenticated
      with check (owner_id = (select auth.uid()) and (select pro.is_owner()));
  end if;
end $$;

-- Server-owned metadata: identity is immutable, revision increases on every write.
create or replace function pro.tg_server_metadata() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if new.id is distinct from old.id or new.owner_id is distinct from old.owner_id then
      raise exception 'immutable_identity' using errcode = 'P0001';
    end if;
    new.created_at := old.created_at;
    new.revision := old.revision + 1;
  else
    new.revision := 1;
  end if;
  new.server_updated_at := now();
  return new;
end $$;

-- Appends the committed row state to the change log. Security definer: the log is not client-writable.
create or replace function pro.tg_change_log() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into pro.change_log (owner_id, table_name, record_id, record)
  values (new.owner_id, tg_table_name, new.id, to_jsonb(new));
  return null;
end $$;
revoke execute on function pro.tg_change_log() from public;

-- Record-level last-write-wins: (logical edit time, device id, per-device sequence), byte order.
create or replace function pro.lww_newer(incoming jsonb, existing jsonb) returns boolean
language sql immutable set search_path = ''
as $$
  select ((incoming->>'updated_at')::timestamptz, (incoming->>'device_id') collate "C", (incoming->>'client_seq')::bigint)
       > ((existing->>'updated_at')::timestamptz, (existing->>'device_id') collate "C", (existing->>'client_seq')::bigint)
$$;

-- Finished workouts may only be written on their own local day (no backdating, same-day corrections
-- only). Offline same-day edits synced later pass because updated_at is the logical edit time.
create or replace function pro.tg_session_day_guard() returns trigger
language plpgsql set search_path = ''
as $$
declare
  v_local_date date;
  v_tz text;
begin
  if tg_table_name = 'sessions' then
    v_local_date := new.local_date;
    v_tz := new.timezone;
  elsif tg_table_name in ('session_exercises', 'session_reviews') then
    select s.local_date, s.timezone into v_local_date, v_tz from pro.sessions s where s.id = new.session_id;
  elsif tg_table_name = 'session_sets' then
    select s.local_date, s.timezone into v_local_date, v_tz
      from pro.session_exercises e join pro.sessions s on s.id = e.session_id
     where e.id = new.session_exercise_id;
  end if;
  if v_local_date is not null and (new.updated_at at time zone v_tz)::date <> v_local_date then
    raise exception 'session_day_closed' using errcode = 'P0001', hint = 'Only same-day corrections of a workout are allowed.';
  end if;
  return new;
end $$;
