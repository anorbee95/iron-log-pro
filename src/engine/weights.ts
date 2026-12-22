// Achievable-weight calculator (ILP-03-06). Pure, deterministic; all arithmetic in grams to avoid float drift.
// Only weights that can actually be assembled from the owner's inventory are ever proposed.

export interface Stock {
  weightKg: number;
  /** Number of physical pieces owned. */
  count: number;
}

const g = (kg: number) => Math.round(kg * 1000);
const kg = (grams: number) => grams / 1000;

/** All sums reachable using at most `limit(stock)` pieces of each weight. Returns grams → min-piece combination. */
function boundedSums(stocks: Stock[], limit: (s: Stock) => number): Map<number, number[]> {
  const sorted = [...stocks].filter((s) => s.weightKg > 0 && s.count > 0).sort((a, b) => b.weightKg - a.weightKg);
  let reach = new Map<number, number[]>([[0, sorted.map(() => 0)]]);
  sorted.forEach((s, i) => {
    const w = g(s.weightKg);
    const max = Math.max(0, limit(s));
    const next = new Map(reach);
    for (const [sum, combo] of reach) {
      for (let k = 1; k <= max; k++) {
        const total = sum + k * w;
        const candidate = combo.slice();
        candidate[i] = (candidate[i] ?? 0) + k;
        const pieces = candidate.reduce((a, b) => a + b, 0);
        const existing = next.get(total);
        if (!existing || existing.reduce((a, b) => a + b, 0) > pieces) next.set(total, candidate);
      }
    }
    reach = next;
  });
  // Re-key combos to weights for callers.
  const out = new Map<number, number[]>();
  for (const [sum, combo] of reach) out.set(sum, combo.flatMap((n, i) => Array(n).fill(g(sorted[i]?.weightKg ?? 0)) as number[]));
  return out;
}

const sortedKg = (grams: Iterable<number>) => [...new Set(grams)].sort((a, b) => a - b).map(kg);

/** Barbell: bar + identical plates on both sides; each plate weight usable floor(count/2) times per side. */
export function barbellWeights(barKg: number, plates: Stock[]): number[] {
  const sides = boundedSums(plates, (s) => Math.floor(s.count / 2));
  return sortedKg([...sides.keys()].map((side) => g(barKg) + 2 * side));
}

/** Plates to load on ONE side for a barbell total, fewest pieces; null if impossible. */
export function plateBreakdown(barKg: number, plates: Stock[], totalKg: number): number[] | null {
  const side = g(totalKg) - g(barKg);
  if (side < 0 || side % 2 !== 0) return null;
  const combo = boundedSums(plates, (s) => Math.floor(s.count / 2)).get(side / 2);
  return combo ? combo.map(kg).sort((a, b) => b - a) : null;
}

/**
 * Adjustable dumbbells: handle + identical plates on both ends. `dumbbells` = how many are loaded
 * identically at once (2 for a pair, 1 for single-arm work).
 */
export function adjustableDumbbellWeights(handleKg: number, handles: number, plates: Stock[], dumbbells: 1 | 2): number[] {
  if (handles < dumbbells) return [];
  const sides = boundedSums(plates, (s) => Math.floor(s.count / (2 * dumbbells)));
  return sortedKg([...sides.keys()].map((side) => g(handleKg) + 2 * side));
}

/** Fixed dumbbells/kettlebells: a weight is usable if enough identical pieces exist. */
export function fixedWeights(items: Stock[], needed: 1 | 2): number[] {
  return sortedKg(items.filter((i) => i.count >= needed).map((i) => g(i.weightKg)));
}

/** Weight stack (cable or machine) from `minKg` to `maxKg` in `incrementKg` steps. */
export function stackWeights(minKg: number, maxKg: number, incrementKg: number): number[] {
  if (incrementKg <= 0 || maxKg < minKg) return [];
  const out: number[] = [];
  for (let w = g(minKg); w <= g(maxKg); w += g(incrementKg)) out.push(w);
  return sortedKg(out);
}

/** Added load for bodyweight work (belt/vest/held dumbbell): any plate subset, or one dumbbell. 0 = no added load. */
export function addedLoadWeights(plates: Stock[], dumbbells: Stock[]): number[] {
  const plateSums = boundedSums(plates, (s) => s.count);
  return sortedKg([...plateSums.keys(), ...dumbbells.filter((d) => d.count >= 1).map((d) => g(d.weightKg))]);
}

export function nearestAchievable(achievable: readonly number[], targetKg: number, direction: 'up' | 'down' | 'nearest' = 'nearest'): number | null {
  if (achievable.length === 0) return null;
  const t = g(targetKg);
  if (direction === 'up') return achievable.find((w) => g(w) >= t) ?? null;
  if (direction === 'down') return [...achievable].reverse().find((w) => g(w) <= t) ?? null;
  return achievable.reduce((best, w) => (Math.abs(g(w) - t) < Math.abs(g(best) - t) ? w : best));
}

export interface IncreaseProposal {
  currentKg: number;
  /** current + configured increment (what the rule asked for). */
  theoreticalKg: number;
  /** Next weight that can really be loaded, or null when nothing heavier is available. */
  achievableKg: number | null;
  deltaKg: number | null;
  deltaPct: number | null;
  /** The real step is larger than the configured increment: show it and require approval. */
  largeJump: boolean;
}

export function proposeIncrease(currentKg: number, incrementKg: number, achievable: readonly number[]): IncreaseProposal {
  const theoretical = kg(g(currentKg) + g(incrementKg));
  const next = nearestAchievable(achievable.filter((w) => g(w) > g(currentKg)), theoretical, 'up');
  if (next === null) return { currentKg, theoreticalKg: theoretical, achievableKg: null, deltaKg: null, deltaPct: null, largeJump: false };
  const delta = kg(g(next) - g(currentKg));
  return {
    currentKg,
    theoreticalKg: theoretical,
    achievableKg: next,
    deltaKg: delta,
    deltaPct: currentKg > 0 ? Math.round((delta / currentKg) * 1000) / 10 : null,
    largeJump: g(delta) > g(incrementKg),
  };
}
