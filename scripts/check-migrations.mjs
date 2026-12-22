#!/usr/bin/env node
// Migration safety guard for Iron Log Pro (ILP-00-02).
// Fails when a migration contains destructive statements or touches objects outside the `pro` schema.
// Usage: node scripts/check-migrations.mjs [migrationsDir]
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

export const APPROVAL_MARKER = /--\s*ilp:owner-approved-destructive\s+\d{4}-\d{2}-\d{2}\s+\S+/i;
export const FILENAME_PATTERN = /^\d{14}_[a-z0-9_]+\.sql$/;

const OWN_SCHEMA = 'pro';
const READ_SCHEMAS = new Set(['pro', 'auth', 'storage', 'extensions', 'pg_catalog']);

const IDENT = String.raw`(?:"[^"]+"|[a-z_][a-z0-9_$]*)`;
const QUALIFIED = String.raw`(${IDENT})\s*\.\s*(${IDENT})`;

/** Replace comments and single-quoted literals with spaces, keeping offsets and newlines. */
export function maskSql(sql) {
  let out = '';
  let i = 0;
  const blank = (s) => s.replace(/[^\n]/g, ' ');
  while (i < sql.length) {
    const two = sql.slice(i, i + 2);
    if (two === '--') {
      const end = sql.indexOf('\n', i);
      const stop = end === -1 ? sql.length : end;
      out += blank(sql.slice(i, stop));
      i = stop;
    } else if (two === '/*') {
      const end = sql.indexOf('*/', i + 2);
      const stop = end === -1 ? sql.length : end + 2;
      out += blank(sql.slice(i, stop));
      i = stop;
    } else if (sql[i] === "'") {
      let j = i + 1;
      while (j < sql.length) {
        if (sql[j] === "'" && sql[j + 1] === "'") { j += 2; continue; }
        if (sql[j] === "'") break;
        j++;
      }
      const stop = Math.min(j + 1, sql.length);
      out += "'" + blank(sql.slice(i + 1, stop - 1)) + (stop - 1 > i ? "'" : '');
      i = stop;
    } else {
      out += sql[i];
      i++;
    }
  }
  return out;
}

const unquote = (id) => id.replace(/^"|"$/g, '').toLowerCase();

function lineOf(text, index) {
  let line = 1;
  for (let k = 0; k < index; k++) if (text.charCodeAt(k) === 10) line++;
  return line;
}

const LINE_RULES = [
  // Relaxing a constraint (DROP NOT NULL / DROP DEFAULT) removes no data and is allowed.
  { rule: 'no-drop', re: /\bdrop\s+(?!not\s+null\b|default\b)[a-z]/i, message: 'DROP is not allowed (additive migrations only).' },
  { rule: 'no-truncate', re: /\btruncate\b/i, message: 'TRUNCATE is not allowed.' },
  { rule: 'no-delete', re: /\bdelete\s+from\b/i, message: 'DELETE FROM is not allowed in migrations.' },
  { rule: 'no-rename', re: /\brename\s+(?:to|column|constraint)\b/i, message: 'RENAME is not allowed (breaks the previous app version).' },
];

/**
 * Check one migration's SQL text.
 * @returns {{file:string,line:number,rule:string,message:string}[]}
 */
export function checkSql(sql, file = '<sql>') {
  const issues = [];
  const masked = maskSql(sql);
  const rawLines = sql.split('\n');
  const maskedLines = masked.split('\n');

  maskedLines.forEach((text, idx) => {
    const approved = APPROVAL_MARKER.test(rawLines[idx] ?? '');
    for (const { rule, re, message } of LINE_RULES) {
      if (re.test(text) && !approved) issues.push({ file, line: idx + 1, rule, message });
    }
  });

  // Statement-level grant checks.
  const grantRe = /\bgrant\b[^;]*?\bto\b([^;]*)/gi;
  for (const m of masked.matchAll(grantRe)) {
    if (/\b(anon|public)\b/i.test(m[1])) {
      issues.push({ file, line: lineOf(masked, m.index), rule: 'no-anon-grant', message: 'GRANT to anon/public is not allowed.' });
    }
  }

  // CREATE SCHEMA must be `pro`.
  for (const m of masked.matchAll(new RegExp(String.raw`\bcreate\s+schema\s+(?:if\s+not\s+exists\s+)?(${IDENT})`, 'gi'))) {
    if (unquote(m[1]) !== OWN_SCHEMA) {
      issues.push({ file, line: lineOf(masked, m.index), rule: 'schema-scope', message: `CREATE SCHEMA ${m[1]} is outside the allowed namespace.` });
    }
  }

  // DDL targets must be schema-qualified and live in `pro`.
  const ddl = new RegExp(
    String.raw`\b(?:create\s+(?:or\s+replace\s+)?(?:unique\s+)?(?:materialized\s+view|table|view|function|procedure|type|sequence|domain)|alter\s+(?:table|view|function|procedure|type|sequence|domain))\s+(?:if\s+(?:not\s+)?exists\s+)?(?:only\s+)?(${IDENT})(\s*\.\s*${IDENT})?`,
    'gi',
  );
  for (const m of masked.matchAll(ddl)) {
    if (!m[2]) {
      issues.push({ file, line: lineOf(masked, m.index), rule: 'schema-qualified', message: `Object "${m[1]}" must be schema-qualified (pro.<name>).` });
    } else if (unquote(m[1]) !== OWN_SCHEMA) {
      issues.push({ file, line: lineOf(masked, m.index), rule: 'schema-scope', message: `DDL on ${m[1]}${m[2].replace(/\s/g, '')} is outside the pro schema.` });
    }
  }

  // Indexes, triggers and policies: the table after ON must be pro.*, except policies on storage.objects.
  const onTarget = new RegExp(String.raw`\bcreate\s+(?:or\s+replace\s+)?(index|unique\s+index|trigger|policy)\b[^;]*?\bon\s+(?:only\s+)?${QUALIFIED}`, 'gi');
  for (const m of masked.matchAll(onTarget)) {
    const kind = m[1].toLowerCase();
    const schema = unquote(m[2]);
    const table = unquote(m[3]);
    const allowed = schema === OWN_SCHEMA || (kind === 'policy' && schema === 'storage' && table === 'objects');
    if (!allowed) {
      issues.push({ file, line: lineOf(masked, m.index), rule: 'schema-scope', message: `CREATE ${kind.toUpperCase()} on ${schema}.${table} is outside the allowed scope.` });
    }
  }

  // Writes: INSERT INTO / UPDATE only pro.* (and storage.buckets for the private photo bucket).
  const writes = new RegExp(String.raw`\b(insert\s+into|update)\s+(?:only\s+)?${QUALIFIED}`, 'gi');
  for (const m of masked.matchAll(writes)) {
    const schema = unquote(m[2]);
    const table = unquote(m[3]);
    const allowed = schema === OWN_SCHEMA || (schema === 'storage' && table === 'buckets' && /^insert/i.test(m[1]));
    if (!allowed) {
      issues.push({ file, line: lineOf(masked, m.index), rule: 'schema-scope', message: `Write to ${schema}.${table} is not allowed.` });
    }
  }

  // Reads / references: only known schemas (never legacy tables in public or elsewhere).
  const reads = new RegExp(String.raw`(?<!\bdistinct\s+)\b(from|join|references)\s+(?:only\s+)?${QUALIFIED}`, 'gi');
  for (const m of masked.matchAll(reads)) {
    const schema = unquote(m[2]);
    if (!READ_SCHEMAS.has(schema)) {
      issues.push({ file, line: lineOf(masked, m.index), rule: 'no-legacy-read', message: `Reference to ${schema}.${unquote(m[3])} is outside the allowed schemas.` });
    }
  }

  return issues;
}

/** Check every .sql file in a directory. */
export function checkDirectory(dir) {
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return { files: 0, issues: [] };
  const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  const issues = [];
  for (const f of files) {
    if (!FILENAME_PATTERN.test(f)) {
      issues.push({ file: f, line: 0, rule: 'filename', message: 'Expected YYYYMMDDHHMMSS_snake_case_name.sql' });
    }
    issues.push(...checkSql(readFileSync(join(dir, f), 'utf8'), f));
  }
  return { files: files.length, issues };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const dir = process.argv[2] ?? join(process.cwd(), 'supabase', 'migrations');
  const { files, issues } = checkDirectory(dir);
  if (files === 0) {
    console.log(`check-migrations: no migration files in ${basename(dir)}/ — nothing to check.`);
    process.exit(0);
  }
  for (const i of issues) console.error(`${i.file}:${i.line} [${i.rule}] ${i.message}`);
  if (issues.length) {
    console.error(`check-migrations: ${issues.length} issue(s) in ${files} file(s).`);
    process.exit(1);
  }
  console.log(`check-migrations: ${files} file(s) OK.`);
}
