import { holdUpdates, isUpdateBlocked, subscribeUpdateGuard } from './update-guard';

describe('update guard', () => {
  it('blocks updates while any hold is active', () => {
    const calls: boolean[] = [];
    const unsub = subscribeUpdateGuard(() => calls.push(isUpdateBlocked()));
    const releaseWorkout = holdUpdates('active-workout');
    const releaseRestore = holdUpdates('restore');
    expect(isUpdateBlocked()).toBe(true);
    releaseWorkout();
    expect(isUpdateBlocked()).toBe(true);
    releaseRestore();
    expect(isUpdateBlocked()).toBe(false);
    expect(calls).toEqual([true, true, true, false]);
    unsub();
  });
});
