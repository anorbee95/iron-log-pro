import { Fingerprint } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { browserLockEnvironment, readLockConfig, unlock, type LockEnvironment } from '@/app/lock/device-lock';
import { Button } from '@/ui/components/button';

/**
 * When the app lock is enabled, nothing below this gate is rendered until the platform authenticator
 * verifies the user — so photos and logs are not in the DOM while locked.
 */
export function LockGate({ children, env: injected }: { children: ReactNode; env?: LockEnvironment }) {
  const [env] = useState<LockEnvironment>(() => injected ?? browserLockEnvironment());
  const [locked, setLocked] = useState(() => readLockConfig(env) !== null);
  const [failed, setFailed] = useState(false);
  const hiddenAt = useRef<number | null>(null);

  useEffect(() => {
    const onVisibility = () => {
      const config = readLockConfig(env);
      if (!config) return;
      if (document.visibilityState === 'hidden') hiddenAt.current = Date.now();
      else if (hiddenAt.current !== null && Date.now() - hiddenAt.current >= config.relockAfterSeconds * 1000) setLocked(true);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [env]);

  const tryUnlock = useCallback(async () => {
    const config = readLockConfig(env);
    if (!config) {
      setLocked(false);
      return;
    }
    const ok = await unlock(env, config);
    setFailed(!ok);
    if (ok) setLocked(false);
  }, [env]);

  if (!locked) return <>{children}</>;
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-5 px-6 text-center pt-safe pb-safe">
      <Fingerprint aria-hidden className="size-14 text-accent-ink" strokeWidth={1.5} />
      <h1 className="type-display text-4xl">Zárolva</h1>
      <p className="max-w-xs text-[15px] text-muted">Az adataid az eszköz azonosítása után jelennek meg.</p>
      {failed ? <p role="alert" className="text-sm text-danger">Az azonosítás nem sikerült. Próbáld újra.</p> : null}
      <Button size="lg" onClick={() => void tryUnlock()}>Feloldás</Button>
    </div>
  );
}
