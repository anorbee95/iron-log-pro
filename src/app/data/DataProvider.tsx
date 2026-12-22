import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { openOwnerDb } from '@/data/local/db';
import { LocalStore } from '@/data/local/store';
import { SyncEngine, type SyncStatus } from '@/data/sync/engine';
import { syncPhotos } from '@/data/photo-sync';
import type { PhotoStorage, RemoteAdapter } from '@/data/sync/types';

interface DataContextValue {
  ownerKey: string;
  store: LocalStore;
  engine: SyncEngine;
  /** Set when the owner's session expired: data stays usable, uploads wait for a new sign-in. */
  syncBlocked: 'reauth' | null;
  /** Private photo storage when signed in; null in local mode. */
  photos: PhotoStorage | null;
}

const DataContext = createContext<DataContextValue | null>(null);
const SYNC_DEBOUNCE_MS = 1500;

interface DataProviderProps {
  ownerKey: string;
  remote: RemoteAdapter | null;
  syncBlocked?: 'reauth' | null;
  children: ReactNode;
  fallback?: ReactNode;
}

export function DataProvider({ ownerKey, remote, syncBlocked = null, children, fallback = null }: DataProviderProps) {
  const [value, setValue] = useState<DataContextValue | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let cleanup: (() => void) | undefined;
    openOwnerDb(ownerKey)
      .then((db) => {
        if (cancelled) {
          db.close();
          return;
        }
        const store = new LocalStore(db, { ownerId: ownerKey, now: Date.now, uuid: () => crypto.randomUUID() });
        const engine = new SyncEngine(store, syncBlocked ? null : remote);
        let timer: ReturnType<typeof setTimeout> | undefined;
        const photos = syncBlocked ? null : (remote?.photos ?? null);
        let photoRun: Promise<unknown> = Promise.resolve();
        const kick = () => {
          void engine.syncNow().then(() => {
            // Photo files follow the record sync; serialised so two runs never upload the same file.
            if (photos) photoRun = photoRun.then(() => syncPhotos(store, photos)).catch(() => undefined);
          });
        };
        const unsub = store.subscribe(() => {
          clearTimeout(timer);
          timer = setTimeout(kick, SYNC_DEBOUNCE_MS);
        });
        const onVisible = () => { if (document.visibilityState === 'visible') kick(); };
        window.addEventListener('online', kick);
        document.addEventListener('visibilitychange', onVisible);
        kick();
        setValue({ ownerKey, store, engine, syncBlocked, photos });
        cleanup = () => {
          clearTimeout(timer);
          engine.dispose();
          unsub();
          window.removeEventListener('online', kick);
          document.removeEventListener('visibilitychange', onVisible);
          db.close();
        };
      })
      .catch(() => setError('A helyi adatbázis nem nyitható meg. Privát böngészés vagy betelt tárhely okozhatja.'));
    return () => {
      cancelled = true;
      cleanup?.();
      setValue(null);
    };
  }, [ownerKey, remote, syncBlocked]);

  if (error) return <p role="alert" className="p-6 text-danger">{error}</p>;
  if (!value) return <>{fallback}</>;
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSyncStatus(): SyncStatus & { blocked: 'reauth' | null } {
  const { engine, syncBlocked } = useData();
  const status = useSyncExternalStore((l) => engine.subscribe(l), () => engine.getStatus());
  return { ...status, blocked: syncBlocked };
}
