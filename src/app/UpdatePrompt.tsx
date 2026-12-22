import { useRegisterSW } from 'virtual:pwa-register/react';
import { useUpdateBlocked } from '@/app/update-guard';
import { Button } from '@/ui/components/button';

/**
 * Non-blocking notice when a new app version is waiting. The new service worker is activated only
 * when the user taps "Frissítés", and the notice stays hidden while an active workout holds updates.
 */
export function UpdatePrompt() {
  const blocked = useUpdateBlocked();
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({ immediate: true });

  if (blocked) return null;
  if (!needRefresh) return null;

  return (
    <div role="status" className="motion-rise fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-center gap-3 rounded-[var(--radius-panel)] border border-line-strong bg-raised p-3 lg:bottom-6">
      <p className="min-w-0 flex-1 text-sm">Új verzió érhető el.</p>
      <Button variant="ghost" onClick={() => setNeedRefresh(false)}>Később</Button>
      <Button onClick={() => void updateServiceWorker(true)}>Frissítés</Button>
    </div>
  );
}
