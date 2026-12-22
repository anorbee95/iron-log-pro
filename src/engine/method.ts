import { z } from 'zod';
import type { Rir } from '@/domain/program/types';

// Methodology profiles (ILP-05-06). All numbers are ENGINEERING DEFAULTS to be validated, not prescriptions.
export const RULE_VERSION = '1.0.0';

const rir = z.enum(['0', '1', '2', '3', '4', '5', '5+']);
export const methodConfigSchema = z.object({
  cycleLengthWeeks: z.number().int().min(2).max(16),
  /** Target RIR per week; the last entry applies to a planned deload week when deload is on. */
  rirByWeek: z.array(rir).min(2).max(16),
  deload: z.object({
    enabled: z.boolean(),
    volumeFactor: z.number().min(0.3).max(1),
    loadFactor: z.number().min(0.5).max(1),
    rir,
  }),
  incrementKg: z.number().min(0.25).max(10),
  repMin: z.number().int().min(1).max(30),
  repMax: z.number().int().min(1).max(50),
  workSets: z.number().int().min(1).max(8),
  /** Comparable sessions needed for a trend / for a preliminary low-confidence signal. */
  trendMinSessions: z.number().int().min(2).max(8),
  preliminaryMinSessions: z.number().int().min(1).max(7),
  reductionPct: z.number().min(1).max(20),
}).refine((c) => c.repMin <= c.repMax, { message: 'A minimum ismétlés nem lehet nagyobb a maximumnál.', path: ['repMax'] })
  .refine((c) => c.rirByWeek.length === c.cycleLengthWeeks, { message: 'A heti RIR-célok száma egyezzen meg a ciklus hosszával.', path: ['rirByWeek'] })
  .refine((c) => c.preliminaryMinSessions < c.trendMinSessions, { message: 'Az előzetes jelzés kevesebb edzésből álljon, mint a trend.', path: ['preliminaryMinSessions'] });

export type MethodConfig = z.infer<typeof methodConfigSchema>;
export type PresetKey = 'hypertrophy' | 'strength' | 'recomposition' | 'fitness';

const base = { trendMinSessions: 3, preliminaryMinSessions: 2, reductionPct: 5, incrementKg: 2 } as const;
const six = (r: Rir[]): Rir[] => r;

export const PRESETS: Record<PresetKey, { name: string; config: MethodConfig }> = {
  hypertrophy: { name: 'Izomépítés', config: { ...base, cycleLengthWeeks: 6, rirByWeek: six(['3', '3', '2', '2', '1', '4']), deload: { enabled: true, volumeFactor: 0.5, loadFactor: 0.9, rir: '4' }, repMin: 8, repMax: 12, workSets: 3 } },
  strength: { name: 'Erőnövelés', config: { ...base, cycleLengthWeeks: 6, rirByWeek: six(['3', '2', '2', '1', '1', '4']), deload: { enabled: true, volumeFactor: 0.6, loadFactor: 0.85, rir: '4' }, repMin: 4, repMax: 6, workSets: 4 } },
  recomposition: { name: 'Fogyás melletti izommegőrzés', config: { ...base, cycleLengthWeeks: 6, rirByWeek: six(['3', '3', '2', '2', '2', '4']), deload: { enabled: true, volumeFactor: 0.5, loadFactor: 0.9, rir: '4' }, repMin: 6, repMax: 10, workSets: 3 } },
  fitness: { name: 'Általános fittség', config: { ...base, cycleLengthWeeks: 6, rirByWeek: six(['3', '3', '3', '2', '2', '4']), deload: { enabled: true, volumeFactor: 0.5, loadFactor: 0.9, rir: '4' }, repMin: 10, repMax: 15, workSets: 2 } },
};

/** Validates a custom profile; returns Hungarian messages, empty when valid. */
export function validateMethod(c: unknown): string[] {
  const r = methodConfigSchema.safeParse(c);
  return r.success ? [] : r.error.issues.map((i) => i.message.startsWith('Too') || i.message.startsWith('Invalid') ? `Érvénytelen érték: ${i.path.join('.')}` : i.message);
}

/** Effective target RIR: set override > exercise override > weekly cycle default (spec §1). */
export function effectiveTargetRir(setOverride: Rir | null | undefined, exerciseTarget: Rir | null | undefined, weekTarget: Rir | null | undefined): Rir | null {
  return setOverride ?? exerciseTarget ?? weekTarget ?? null;
}
