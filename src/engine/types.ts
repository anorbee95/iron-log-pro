// Shared engine contracts (TRAINING_ENGINE_SPEC). Pure data, no IO.
import type { Rir } from '@/domain/program/types';

export type Confidence = 'low' | 'medium' | 'high';
export type Severity = 'info' | 'recommendation' | 'warning';

/** Every engine output is explainable and traceable to the records it used. */
export interface Recommendation<TBefore = unknown, TAfter = unknown> {
  kind: string;
  severity: Severity;
  confidence: Confidence;
  sourceIds: string[];
  reasonHu: string;
  before: TBefore;
  after: TAfter;
  ruleVersion: string;
  /** rule + entity + relevant signal: identical inputs give an identical fingerprint. */
  fingerprint: string;
  /** Always true: the engine never applies changes itself. */
  requiresApproval: true;
}

/** One logged set as the engine sees it (actual values kept apart from targets). */
export interface LoggedSet {
  sessionId: string;
  /** Local date of the session (YYYY-MM-DD). */
  date: string;
  exerciseRef: string;
  setType: 'work' | 'warmup';
  status: 'done' | 'skipped';
  loadKg: number | null;
  addedKg: number | null;
  assistKg: number | null;
  reps: number | null;
  /** Actual RIR; null = not recorded (never replaced by the target). */
  rir: Rir | null;
  failed: boolean;
  targetRepMin: number;
  targetRepMax: number;
  targetRir: Rir | null;
  /** Sessions in a deload week are kept apart from trend analysis. */
  deload: boolean;
}

/** '5+' is a lower bound of 5; null stays unknown. */
export const rirValue = (r: Rir | null): number | null => (r === null ? null : r === '5+' ? 5 : Number(r));
export const fingerprint = (...parts: (string | number | null)[]) => parts.map((p) => String(p ?? '-')).join('|');
