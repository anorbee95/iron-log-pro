// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { validateTracking, renderReport } from '../scripts/render-report.mjs';

const load = () => JSON.parse(readFileSync(new URL('../tracking/tickets.json', import.meta.url), 'utf8'));
const spec = JSON.parse(readFileSync(new URL('../docs/spec/tickets.json', import.meta.url), 'utf8'));

describe('ticket tracking', () => {
  it('is valid', () => {
    expect(validateTracking(load())).toEqual([]);
  });

  it('preserves every approved ticket with its scope and acceptance criteria', () => {
    const tracked = Object.fromEntries(load().tickets.map((t) => [t.id, t]));
    for (const s of spec) {
      expect(tracked[s.id], s.id).toBeDefined();
      expect(tracked[s.id].description).toBe(s.scope);
      expect(tracked[s.id].acceptanceCriteria).toBe(s.acceptance);
      expect(tracked[s.id].priority).toBe(s.priority);
    }
  });

  it('rejects Completed without manual verification', () => {
    const data = load();
    const t = data.tickets.find((x) => x.id === 'ILP-01-01');
    Object.assign(t, { status: 'Completed', manualVerification: '', testingResults: 'x', implementationSummary: 'x' });
    expect(validateTracking(data).join('\n')).toMatch(/ILP-01-01: Completed without recorded manual verification/);
  });

  it('rejects unknown statuses', () => {
    const data = load();
    data.tickets[5].status = 'Tervezett';
    expect(validateTracking(data).some((e) => e.includes('invalid status'))).toBe(true);
  });

  it('renders a report containing every ticket', () => {
    const report = renderReport(load());
    for (const s of spec) expect(report).toContain(`### ${s.id} — ${s.title}`);
  });
});
