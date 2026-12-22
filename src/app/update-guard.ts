import { useSyncExternalStore } from 'react';

// Activities that must not be interrupted by a service-worker update (e.g. an active workout, a restore).
// While any hold is active the update prompt stays hidden; the waiting worker is not activated.
const holds = new Set<string>();
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((l) => l());

export function holdUpdates(reason: string): () => void {
  holds.add(reason);
  emit();
  return () => {
    holds.delete(reason);
    emit();
  };
}

export function isUpdateBlocked(): boolean {
  return holds.size > 0;
}

export function subscribeUpdateGuard(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useUpdateBlocked(): boolean {
  return useSyncExternalStore(subscribeUpdateGuard, isUpdateBlocked, isUpdateBlocked);
}
