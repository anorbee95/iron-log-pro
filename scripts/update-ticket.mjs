#!/usr/bin/env node
// Updates one ticket in tracking/tickets.json from a JSON patch file, then regenerates the report.
// Usage: node scripts/update-ticket.mjs patches.json   (array of { id, ...fields })
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const file = 'tracking/tickets.json';
const data = JSON.parse(readFileSync(file, 'utf8'));
const patches = JSON.parse(readFileSync(process.argv[2], 'utf8'));
for (const p of patches) {
  const t = data.tickets.find((x) => x.id === p.id);
  if (!t) throw new Error(`Unknown ticket ${p.id}`);
  Object.assign(t, p, { updatedAt: p.updatedAt ?? new Date().toISOString().slice(0, 10) });
}
writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
execFileSync(process.execPath, ['scripts/render-report.mjs'], { stdio: 'inherit' });
