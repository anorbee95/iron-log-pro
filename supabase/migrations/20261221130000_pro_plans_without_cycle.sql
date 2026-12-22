-- Purpose: a program may run without a mesocycle, so a scheduled day need not belong to a cycle week;
-- profiles get a structured list of movement patterns to avoid (limitations reach the generator).
-- Tickets: ILP-04-01, ILP-04-06. Additive and idempotent: relaxes a NOT NULL, adds a column with a default.
-- Rollback: no data removed; older app versions ignore the new column.

alter table pro.scheduled_occurrences alter column cycle_week_id drop not null;
alter table pro.profiles add column if not exists avoid_patterns text[] not null default '{}';
