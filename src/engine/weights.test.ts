import { addedLoadWeights, adjustableDumbbellWeights, barbellWeights, fixedWeights, nearestAchievable, plateBreakdown, proposeIncrease, stackWeights } from './weights';

describe('barbell weights (TRAINING_ENGINE_SPEC fixture)', () => {
  const plates = [{ weightKg: 5, count: 2 }, { weightKg: 2.5, count: 2 }];
  it('20 kg bar with 2×5 + 2×2.5: 35 kg reachable, 36 kg not', () => {
    const w = barbellWeights(20, plates);
    expect(w).toEqual([20, 25, 30, 35]);
    expect(w).not.toContain(36);
    expect(plateBreakdown(20, plates, 35)).toEqual([5, 2.5]);
    expect(plateBreakdown(20, plates, 36)).toBeNull();
  });

  it('never uses more plates than owned and only symmetric loading', () => {
    const w = barbellWeights(20, [{ weightKg: 10, count: 3 }]);
    expect(w).toEqual([20, 40]);
  });

  it('handles fractional plates without float drift', () => {
    expect(barbellWeights(20, [{ weightKg: 1.25, count: 2 }, { weightKg: 0.5, count: 2 }])).toEqual([20, 21, 22.5, 23.5]);
  });

  it('chooses the fewest plates per side', () => {
    expect(plateBreakdown(20, [{ weightKg: 10, count: 2 }, { weightKg: 5, count: 4 }], 40)).toEqual([10]);
  });
});

describe('dumbbells, stacks and added load', () => {
  it('adjustable pair needs plates for both dumbbells', () => {
    expect(adjustableDumbbellWeights(2, 2, [{ weightKg: 2.5, count: 4 }], 2)).toEqual([2, 7]);
    expect(adjustableDumbbellWeights(2, 2, [{ weightKg: 2.5, count: 4 }], 1)).toEqual([2, 7, 12]);
    expect(adjustableDumbbellWeights(2, 1, [{ weightKg: 2.5, count: 4 }], 2)).toEqual([]);
  });

  it('fixed pairs require two identical pieces', () => {
    expect(fixedWeights([{ weightKg: 10, count: 2 }, { weightKg: 12, count: 1 }], 2)).toEqual([10]);
    expect(fixedWeights([{ weightKg: 10, count: 2 }, { weightKg: 12, count: 1 }], 1)).toEqual([10, 12]);
  });

  it('builds a weight stack', () => {
    expect(stackWeights(5, 25, 5)).toEqual([5, 10, 15, 20, 25]);
    expect(stackWeights(5, 25, 0)).toEqual([]);
  });

  it('added load: any plate subset or one dumbbell', () => {
    expect(addedLoadWeights([{ weightKg: 5, count: 1 }, { weightKg: 10, count: 1 }], [{ weightKg: 12, count: 1 }])).toEqual([0, 5, 10, 12, 15]);
  });
});

describe('next achievable weight', () => {
  it('70 kg with 2 kg step resolves to 72 when available', () => {
    const p = proposeIncrease(70, 2, [60, 70, 72, 75]);
    expect(p).toMatchObject({ theoreticalKg: 72, achievableKg: 72, deltaKg: 2, largeJump: false });
  });

  it('flags a larger real step with absolute and percentage delta', () => {
    const p = proposeIncrease(30, 1, [30, 35]);
    expect(p).toMatchObject({ achievableKg: 35, deltaKg: 5, deltaPct: 16.7, largeJump: true });
  });

  it('proposes nothing when no heavier weight exists', () => {
    expect(proposeIncrease(35, 2, [20, 25, 30, 35]).achievableKg).toBeNull();
  });

  it('rounds to the nearest achievable in a direction', () => {
    expect(nearestAchievable([20, 25, 30], 27, 'down')).toBe(25);
    expect(nearestAchievable([20, 25, 30], 27, 'up')).toBe(30);
    expect(nearestAchievable([20, 25, 30], 27)).toBe(25);
    expect(nearestAchievable([], 27)).toBeNull();
  });
});
