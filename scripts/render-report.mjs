#!/usr/bin/env node
// Validates tracking/tickets.json and renders docs/DEVELOPMENT_REPORT.md from it.
// Usage: node scripts/render-report.mjs          -> validate + write report
//        node scripts/render-report.mjs --check  -> validate + fail if report is out of date
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const STATUSES = ['Planned', 'In Progress', 'Testing', 'Review', 'Completed', 'Blocked', 'Deferred'];
const REQUIRED = ['id', 'phase', 'priority', 'title', 'dependencies', 'description', 'acceptanceCriteria', 'status',
  'implementationSummary', 'testingResults', 'manualVerification', 'knownLimitations', 'outstandingIssues'];

export function validateTracking(data) {
  const errors = [];
  const tickets = data?.tickets;
  if (!Array.isArray(tickets)) return ['tickets must be an array'];
  if (tickets.length !== 75) errors.push(`expected 75 tickets, found ${tickets.length}`);
  const ids = new Set();
  for (const t of tickets) {
    for (const k of REQUIRED) if (!(k in t)) errors.push(`${t.id ?? '?'}: missing field ${k}`);
    if (ids.has(t.id)) errors.push(`${t.id}: duplicate id`);
    ids.add(t.id);
    if (!STATUSES.includes(t.status)) errors.push(`${t.id}: invalid status "${t.status}"`);
    if (t.status === 'Completed') {
      if (!t.manualVerification?.trim()) errors.push(`${t.id}: Completed without recorded manual verification`);
      if (!t.testingResults?.trim()) errors.push(`${t.id}: Completed without testing results`);
      if (!t.implementationSummary?.trim()) errors.push(`${t.id}: Completed without implementation summary`);
    }
  }
  for (const t of tickets) {
    for (const d of t.dependencies ?? []) if (!ids.has(d)) errors.push(`${t.id}: unknown dependency ${d}`);
    if (t.status === 'Completed') {
      for (const d of t.dependencies ?? []) {
        const dep = tickets.find((x) => x.id === d);
        if (dep && !['Completed', 'Review'].includes(dep.status)) errors.push(`${t.id}: Completed but dependency ${d} is ${dep.status}`);
      }
    }
  }
  return errors;
}

const cell = (s) => (s ?? '').toString().replace(/\|/g, '\\|').replace(/\n/g, ' ');

export function renderReport(data) {
  const tickets = data.tickets;
  const lines = ['# Development report', '', '_Generated from `tracking/tickets.json` by `npm run report`. Do not edit by hand._', ''];
  const counts = Object.fromEntries(STATUSES.map((s) => [s, tickets.filter((t) => t.status === s).length]));
  lines.push('## Status overview', '', '| ' + STATUSES.join(' | ') + ' | Total |', '|' + '---|'.repeat(STATUSES.length + 1));
  lines.push('| ' + STATUSES.map((s) => counts[s]).join(' | ') + ` | ${tickets.length} |`, '');
  const phases = [...new Set(tickets.map((t) => t.phase))].sort();
  lines.push('## Phases', '', '| Phase | Tickets | Completed | Review | Open |', '|---|---|---|---|---|');
  for (const p of phases) {
    const ts = tickets.filter((t) => t.phase === p);
    const c = ts.filter((t) => t.status === 'Completed').length;
    const r = ts.filter((t) => t.status === 'Review').length;
    lines.push(`| ${p} | ${ts.length} | ${c} | ${r} | ${ts.length - c - r} |`);
  }
  lines.push('');
  for (const p of phases) {
    lines.push(`## Phase ${p}`, '');
    for (const t of tickets.filter((x) => x.phase === p)) {
      lines.push(`### ${t.id} — ${t.title}`, '');
      lines.push(`- **Status:** ${t.status} · **Priority:** ${t.priority} · **Depends on:** ${t.dependencies.join(', ') || '—'} · **Decisions:** ${t.decisionRefs || '—'}`);
      lines.push(`- **Description:** ${cell(t.description)}`);
      lines.push(`- **Acceptance:** ${cell(t.acceptanceCriteria)}`);
      if (t.implementationSummary) lines.push(`- **Implementation:** ${cell(t.implementationSummary)}`);
      if (t.testingResults) lines.push(`- **Tests:** ${cell(t.testingResults)}`);
      if (t.manualVerification) lines.push(`- **Manual verification:** ${cell(t.manualVerification)}`);
      if (t.knownLimitations) lines.push(`- **Known limitations:** ${cell(t.knownLimitations)}`);
      if (t.outstandingIssues) lines.push(`- **Outstanding:** ${cell(t.outstandingIssues)}`);
      lines.push('');
    }
  }
  return lines.join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = process.cwd();
  const data = JSON.parse(readFileSync(join(root, 'tracking', 'tickets.json'), 'utf8'));
  const errors = validateTracking(data);
  if (errors.length) {
    for (const e of errors) console.error(`tracking: ${e}`);
    process.exit(1);
  }
  const out = join(root, 'docs', 'DEVELOPMENT_REPORT.md');
  const report = renderReport(data);
  if (process.argv.includes('--check')) {
    if (!existsSync(out) || readFileSync(out, 'utf8').replace(/\r\n/g, '\n') !== report) {
      console.error('tracking: docs/DEVELOPMENT_REPORT.md is out of date — run npm run report');
      process.exit(1);
    }
    console.log('tracking: valid, report up to date.');
  } else {
    writeFileSync(out, report);
    console.log('tracking: valid, report written.');
  }
}
