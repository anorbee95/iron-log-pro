import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AuthFailure, type AuthGateway } from '@/app/auth/gateway';

export type AuthState =
  | { kind: 'loading' }
  | { kind: 'local' }
  | { kind: 'signed-out' }
  | { kind: 'not-owner' }
  | { kind: 'needs-network' }
  | { kind: 'owner'; ownerId: string; sessionValid: boolean };

interface AuthContextValue {
  state: AuthState;
  gateway: AuthGateway | null;
  /** Called after a successful code verification. */
  completeSignIn: (userId: string) => Promise<void>;
  /** Ends the session; local data purge is handled by the caller before this. */
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const VERIFIED_KEY = 'ilp.owner.verified';

const readVerified = () => {
  try {
    return localStorage.getItem(VERIFIED_KEY);
  } catch {
    return null;
  }
};
const writeVerified = (uid: string | null) => {
  try {
    if (uid) localStorage.setItem(VERIFIED_KEY, uid);
    else localStorage.removeItem(VERIFIED_KEY);
  } catch {
    // storage unavailable: owner is re-verified on every start
  }
};

export function AuthProvider({ gateway, children }: { gateway: AuthGateway | null; children: ReactNode }) {
  const [state, setState] = useState<AuthState>(gateway ? { kind: 'loading' } : { kind: 'local' });

  const verifyOwner = useCallback(async (uid: string, background: boolean) => {
    if (!gateway) return;
    try {
      const me = await gateway.whoami();
      if (me.uid === uid && me.isOwner) {
        writeVerified(uid);
        setState({ kind: 'owner', ownerId: uid, sessionValid: true });
      } else {
        writeVerified(null);
        await gateway.signOut();
        setState({ kind: 'not-owner' });
      }
    } catch (e) {
      const offline = e instanceof AuthFailure && e.kind === 'offline';
      if (background && offline) return; // keep working offline with the previously verified owner
      setState(offline ? { kind: 'needs-network' } : { kind: 'signed-out' });
    }
  }, [gateway]);

  useEffect(() => {
    if (!gateway) return;
    let cancelled = false;
    void (async () => {
      const uid = await gateway.currentUserId().catch(() => null);
      if (cancelled) return;
      const verified = readVerified();
      if (!uid) {
        // Session gone (expired refresh while offline, or never signed in). A previously verified owner keeps
        // local access; uploads wait until the next sign-in.
        setState(verified ? { kind: 'owner', ownerId: verified, sessionValid: false } : { kind: 'signed-out' });
        return;
      }
      if (verified === uid) {
        setState({ kind: 'owner', ownerId: uid, sessionValid: true });
        void verifyOwner(uid, true);
      } else {
        await verifyOwner(uid, false);
      }
    })();
    const off = gateway.onSignedOut(() => {
      setState((s) => (s.kind === 'owner' ? { ...s, sessionValid: false } : s));
    });
    return () => {
      cancelled = true;
      off();
    };
  }, [gateway, verifyOwner]);

  const completeSignIn = useCallback(async (userId: string) => {
    const previous = readVerified();
    if (previous && previous !== userId) writeVerified(null);
    await verifyOwner(userId, false);
  }, [verifyOwner]);

  const signOut = useCallback(async () => {
    writeVerified(null);
    await gateway?.signOut();
    setState(gateway ? { kind: 'signed-out' } : { kind: 'local' });
  }, [gateway]);

  const value = useMemo(() => ({ state, gateway, completeSignIn, signOut }), [state, gateway, completeSignIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
