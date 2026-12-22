import type { LocalStore } from '@/data/local/store';
import type { ProgramsRow, RecommendationsRow } from '@/data/schema/types.gen';
import { configOf, saveVersion, undoLastSave, versionsOf, type Lookup } from '@/domain/program/repository';
import { applyPatch, type Advice } from '@/engine/coach';

// Recommendation lifecycle (ILP-09-02). Nothing is written before a decision. Accepting a plan patch
// creates a NEW plan version (history untouched) and stores the decision; undo is offered while that
// version is still the current one. Dismissed fingerprints never come back until the fingerprint
// changes (i.e. relevant new data); deferred ones reappear after their date.

export type Decision = 'accepted' | 'dismissed' | 'deferred';

const base = (a: Advice) => ({
  category: a.category, severity: a.severity, confidence: a.confidence, fingerprint: a.fingerprint, rule_version: a.ruleVersion,
  source_refs: { sessions: a.sourceIds, rule: a.rule, title: a.titleHu, exerciseRef: a.exerciseRef, patch: a.patch } as never,
  before: a.before as never, rationale_hu: a.reasonHu,
});

export async function acceptAdvice(store: LocalStore, a: Advice, program: ProgramsRow | null, lookup: Lookup, now: Date = new Date()): Promise<RecommendationsRow> {
  let after: Record<string, unknown> = { ...(a.after ?? {}) };
  if (a.patch) {
    if (!program?.current_version_id) throw new Error('Nincs aktív terv, amelyre a javaslat alkalmazható.');
    const current = (await versionsOf(store, program.id)).find((v) => v.id === program.current_version_id);
    if (!current) throw new Error('A terv aktuális verziója nem található.');
    const saved = await saveVersion(store, program, applyPatch(configOf(current), a.patch), lookup, store.ctx.uuid, `Iron Coach: ${a.titleHu}`);
    after = { ...after, programId: program.id, fromVersionId: current.id, versionId: saved.version.id, version: saved.version.version };
  }
  return store.put('recommendations', { ...base(a), after: after as never, status: 'accepted', decision_reason: null, decided_at: now.toISOString(), defer_until: null });
}

export async function decideAdvice(store: LocalStore, a: Advice, decision: Exclude<Decision, 'accepted'>, opts: { reason?: string | null; deferUntil?: string | null } = {}, now: Date = new Date()): Promise<RecommendationsRow> {
  return store.put('recommendations', {
    ...base(a), after: a.after as never, status: decision, decision_reason: opts.reason?.trim() || null, decided_at: now.toISOString(), defer_until: decision === 'deferred' ? (opts.deferUntil ?? null) : null,
  });
}

/** Undo is possible only while the plan still is the version this acceptance created. */
export function canUndo(rec: RecommendationsRow, programs: readonly ProgramsRow[]): boolean {
  const after = (rec.after ?? {}) as { programId?: string; versionId?: string };
  if (rec.status !== 'accepted' || !after.versionId) return false;
  return programs.some((p) => p.id === after.programId && p.current_version_id === after.versionId);
}

export async function undoAdvice(store: LocalStore, rec: RecommendationsRow, programs: readonly ProgramsRow[], lookup: Lookup): Promise<void> {
  if (!canUndo(rec, programs)) throw new Error('Ez a javaslat már nem vonható vissza, mert a terv azóta változott.');
  const program = programs.find((p) => p.id === (rec.after as { programId: string }).programId) as ProgramsRow;
  await undoLastSave(store, program, lookup, store.ctx.uuid);
  // Content stays as it was; only the status records the undo.
  await store.put('recommendations', { ...stripMeta(rec), status: 'undone' });
}

function stripMeta(r: RecommendationsRow) {
  const { owner_id: _o, updated_at: _u, device_id: _d, client_seq: _c, mutation_id: _m, revision: _r, server_updated_at: _s, deleted_at: _x, ...rest } = r;
  void [_o, _u, _d, _c, _m, _r, _s, _x];
  return rest;
}

/** Which generated advice to show: hides decided fingerprints (deferred until their date). */
export function visibleAdvice(all: readonly Advice[], decisions: readonly RecommendationsRow[], today: string): Advice[] {
  const latest = new Map<string, RecommendationsRow>();
  for (const r of decisions) {
    if (r.deleted_at !== null) continue;
    const cur = latest.get(r.fingerprint);
    if (!cur || (r.decided_at ?? '') > (cur.decided_at ?? '')) latest.set(r.fingerprint, r);
  }
  return all.filter((a) => {
    const d = latest.get(a.fingerprint);
    if (!d) return true;
    if (d.status === 'deferred') return !!d.defer_until && d.defer_until <= today;
    return false; // accepted, dismissed, undone: not repeated without a new fingerprint
  });
}

/** Visible history: accepted decisions only (dismissals stay internal), newest first. */
export const acceptedHistory = (rows: readonly RecommendationsRow[]) => rows.filter((r) => r.deleted_at === null && r.status === 'accepted').sort((a, b) => (b.decided_at ?? '').localeCompare(a.decided_at ?? ''));
