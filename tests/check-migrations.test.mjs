// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkSql, checkDirectory, maskSql } from '../scripts/check-migrations.mjs';

const rules = (sql) => checkSql(sql).map((i) => i.rule);

const VALID = readFileSync(new URL('./fixtures/valid_pro_migration.sql', import.meta.url), 'utf8');

describe('checkSql', () => {
  it('accepts a valid additive pro-schema migration', () => {
    expect(checkSql(VALID)).toEqual([]);
  });

  it.each([
    ['drop table pro.sessions;', 'no-drop'],
    ['alter table pro.sessions drop column notes;', 'no-drop'],
    ['DROP POLICY "x" ON pro.sessions;', 'no-drop'],
    ['truncate pro.sessions;', 'no-truncate'],
    ['delete from pro.sessions where true;', 'no-delete'],
    ['alter table pro.sessions rename column a to b;', 'no-rename'],
  ])('rejects destructive statement: %s', (sql, rule) => {
    expect(rules(sql)).toContain(rule);
  });

  it('allows relaxing NOT NULL / DEFAULT, which removes no data', () => {
    expect(checkSql('alter table pro.scheduled_occurrences alter column cycle_week_id drop not null;')).toEqual([]);
    expect(checkSql('alter table pro.x alter column y drop default;')).toEqual([]);
    expect(rules('alter table pro.x drop constraint y;')).toContain('no-drop');
  });

  it('rejects grants to anon or public', () => {
    expect(rules('grant select on pro.exercises to anon;')).toContain('no-anon-grant');
    expect(rules('grant execute on function pro.is_owner() to public;')).toContain('no-anon-grant');
    expect(rules('grant select on pro.exercises to authenticated;')).toEqual([]);
  });

  it('rejects objects outside the pro schema', () => {
    expect(rules('create table public.workouts (id int);')).toContain('schema-scope');
    expect(rules('create schema legacy;')).toContain('schema-scope');
    expect(rules('alter table auth.users add column x int;')).toContain('schema-scope');
    expect(rules('create index i on public.logs (id);')).toContain('schema-scope');
    expect(rules('create policy p on storage.buckets for select using (true);')).toContain('schema-scope');
  });

  it('requires schema-qualified object names', () => {
    expect(rules('create table workouts (id int);')).toContain('schema-qualified');
  });

  it('rejects writes outside pro and reads of legacy tables', () => {
    expect(rules('update auth.users set email = null;')).toContain('schema-scope');
    expect(rules('insert into public.workouts values (1);')).toContain('schema-scope');
    expect(rules('create view pro.v as select * from public.workout_logs;')).toContain('no-legacy-read');
  });

  it('does not mistake IS DISTINCT FROM row references for table reads', () => {
    expect(checkSql('create function pro.f() returns trigger language plpgsql as $$ begin if new.id is distinct from old.id then return null; end if; return new; end $$;')).toEqual([]);
  });

  it('ignores keywords inside comments and string literals', () => {
    expect(checkSql("-- we never drop table here\ncomment on table pro.x is 'do not truncate or drop table';")).toEqual([]);
    expect(checkSql('/* delete from pro.sessions */ select 1;')).toEqual([]);
  });

  it('allows a destructive line only with an explicit dated owner approval marker', () => {
    expect(rules('drop index pro.old_idx; -- ilp:owner-approved-destructive 2027-02-01 replaced-by-new-index')).toEqual([]);
    expect(rules('drop index pro.old_idx; -- ilp:owner-approved-destructive')).toContain('no-drop');
  });

  it('reports correct line numbers', () => {
    const [issue] = checkSql('select 1;\n\ntruncate pro.x;');
    expect(issue.line).toBe(3);
  });

  it('maskSql keeps length and newlines', () => {
    const sql = "a -- c\n'x''y' /* z\n */ b";
    const masked = maskSql(sql);
    expect(masked.length).toBe(sql.length);
    expect(masked.split('\n').length).toBe(sql.split('\n').length);
  });
});

describe('checkDirectory', () => {
  it('returns zero files for a missing directory', () => {
    expect(checkDirectory('/nonexistent/ilp')).toEqual({ files: 0, issues: [] });
  });

  it('validates file names and content', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ilp-mig-'));
    try {
      writeFileSync(join(dir, '20270101000000_pro_schema.sql'), VALID);
      writeFileSync(join(dir, 'bad name.sql'), 'truncate pro.x;');
      const { files, issues } = checkDirectory(dir);
      expect(files).toBe(2);
      expect(issues.map((i) => i.rule).sort()).toEqual(['filename', 'no-truncate']);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
