import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { applyPreferences, loadPreferences, savePreferences, type Preferences } from './preferences';

interface PreferencesContextValue {
  preferences: Preferences;
  update: (patch: Partial<Omit<Preferences, 'version'>>) => void;
  /** False when the browser refused to persist (private mode, quota); the UI tells the user. */
  persisted: boolean;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

const safeStorage = (): Storage | undefined => {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
};

const lightQuery = () => window.matchMedia?.('(prefers-color-scheme: light)');

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<Preferences>(() => loadPreferences(safeStorage()));
  const [persisted, setPersisted] = useState(true);
  const [systemLight, setSystemLight] = useState<boolean>(() => lightQuery()?.matches ?? false);

  useEffect(() => {
    const q = lightQuery();
    if (!q) return;
    const onChange = (e: MediaQueryListEvent) => setSystemLight(e.matches);
    q.addEventListener('change', onChange);
    return () => q.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    applyPreferences(document.documentElement, preferences, systemLight);
  }, [preferences, systemLight]);

  const update = useCallback((patch: Partial<Omit<Preferences, 'version'>>) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      setPersisted(savePreferences(safeStorage(), next));
      return next;
    });
  }, []);

  const value = useMemo(() => ({ preferences, update, persisted }), [preferences, update, persisted]);
  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used inside PreferencesProvider');
  return ctx;
}
