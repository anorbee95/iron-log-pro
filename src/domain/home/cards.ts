// Home cards (ILP-10-01): fixed catalogue, user-chosen order and visibility (synced preferences).
// "Következő edzés" is always first and cannot be hidden; no welcome filler cards exist.

export const HOME_CARDS = {
  next: 'Következő edzés',
  quicklog: 'Gyors naplózás',
  week: 'Ez a hét',
  cycle: 'Mezociklus',
  stats: 'Heti statisztika',
  recovery: 'Regeneráció',
  coach: 'Iron Coach',
  weight: 'Testsúly',
  milestones: 'Mérföldkövek és rekordok',
} as const;
export type CardKey = keyof typeof HOME_CARDS;
export const DEFAULT_ORDER: CardKey[] = ['next', 'quicklog', 'week', 'coach', 'stats', 'cycle', 'recovery', 'weight', 'milestones'];
export const FIXED_FIRST: CardKey = 'next';

const isKey = (k: unknown): k is CardKey => typeof k === 'string' && k in HOME_CARDS;

/** Stored order → full valid order: unknown keys dropped, missing ones appended, 'next' first. */
export function resolveOrder(stored: unknown): CardKey[] {
  const list = Array.isArray(stored) ? stored.filter(isKey) : [];
  const uniq = [...new Set(list)];
  const full = [...uniq, ...DEFAULT_ORDER.filter((k) => !uniq.includes(k))];
  return [FIXED_FIRST, ...full.filter((k) => k !== FIXED_FIRST)];
}

export function resolveHidden(stored: unknown): CardKey[] {
  return Array.isArray(stored) ? [...new Set(stored.filter(isKey))].filter((k) => k !== FIXED_FIRST) : [];
}

export function moveCard(order: readonly CardKey[], key: CardKey, dir: -1 | 1): CardKey[] {
  const i = order.indexOf(key);
  const j = i + dir;
  if (key === FIXED_FIRST || i < 0 || j < 1 || j >= order.length) return [...order];
  const next = [...order];
  [next[i], next[j]] = [next[j] as CardKey, next[i] as CardKey];
  return next;
}
