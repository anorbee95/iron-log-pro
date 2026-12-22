-- Purpose: bodyweight milestones on the profile; a category for training breaks (illness / vacation / other).
-- Tickets: ILP-08-01, ILP-08-06. Additive and idempotent: two nullable columns, one check constraint.
-- Rollback: no data removed; older app versions ignore the new columns.

alter table pro.profiles add column if not exists weight_milestones jsonb;
alter table pro.interruptions add column if not exists kind text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'interruptions_kind_enum' and conrelid = 'pro.interruptions'::regclass) then
    alter table pro.interruptions add constraint interruptions_kind_enum check (kind in ('illness', 'vacation', 'other'));
  end if;
end $$;
