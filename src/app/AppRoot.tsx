import { useMemo, useState, type ReactNode } from 'react';
import { AuthProvider, useAuth } from '@/app/auth/AuthProvider';
import type { AuthGateway } from '@/app/auth/gateway';
import { LoginPage } from '@/app/auth/LoginPage';
import { DataProvider } from '@/app/data/DataProvider';
import { LockGate } from '@/app/lock/LockGate';
import { getSupabase, SupabaseRemote } from '@/data/remote/supabase';
import type { RemoteAdapter } from '@/data/sync/types';
import { Button } from '@/ui/components/button';

const LOCAL_OWNER_KEY = 'local';

function Splash() {
  return <div className="min-h-dvh" aria-busy="true" aria-label="Betöltés" />;
}

function SignedOutPage({ onLogin }: { onLogin: () => void }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 px-5 pt-safe pb-safe">
      <h1 className="type-display text-[2.75rem]">Kijelentkezve</h1>
      <p className="text-muted">Nincs aktív munkamenet.</p>
      <Button type="button" size="lg" onClick={onLogin}>Bejelentkezés</Button>
    </div>
  );
}

/** Decides what the user may see: sign-in, a blocking notice, or the app with its owner data partition. */
function AuthGate({ children, remoteFactory }: { children: ReactNode; remoteFactory: () => RemoteAdapter | null }) {
  const { state } = useAuth();
  const [showLogin, setShowLogin] = useState(false);
  const remote = useMemo(() => (state.kind === 'owner' && state.sessionValid ? remoteFactory() : null), [state, remoteFactory]);
  switch (state.kind) {
    case 'loading':
      return <Splash />;
    case 'signed-out':
      return showLogin ? <LoginPage /> : <SignedOutPage onLogin={() => setShowLogin(true)} />;
    case 'not-owner':
      return <LoginPage notice="Ez a fiók nem jogosult az Iron Log Pro használatára." />;
    case 'needs-network':
      return (
        <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
          <h1 className="type-display text-4xl">Nincs kapcsolat</h1>
          <p className="max-w-xs text-muted">Az első belépés ellenőrzéséhez internetkapcsolat szükséges.</p>
          <Button onClick={() => location.reload()}>Újrapróbálás</Button>
        </div>
      );
    case 'local':
      return <DataProvider ownerKey={LOCAL_OWNER_KEY} remote={null} fallback={<Splash />}>{children}</DataProvider>;
    case 'owner':
      return (
        <DataProvider ownerKey={state.ownerId} remote={remote} syncBlocked={state.sessionValid ? null : 'reauth'} fallback={<Splash />}>
          {children}
        </DataProvider>
      );
  }
}

export function AppRoot({ children, gateway, remoteFactory }: { children: ReactNode; gateway: AuthGateway | null; remoteFactory?: () => RemoteAdapter | null }) {
  const factory = useMemo(() => remoteFactory ?? (() => { const sb = getSupabase(); return sb ? new SupabaseRemote(sb) : null; }), [remoteFactory]);
  return (
    <AuthProvider gateway={gateway}>
      <LockGate>
        <AuthGate remoteFactory={factory}>{children}</AuthGate>
      </LockGate>
    </AuthProvider>
  );
}
