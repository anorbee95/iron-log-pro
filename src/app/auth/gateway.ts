import type { ProClient } from '@/data/remote/supabase';

export type AuthErrorKind = 'invalid_code' | 'expired_code' | 'rate_limited' | 'not_allowed' | 'offline' | 'invalid_email' | 'unknown';

export class AuthFailure extends Error {
  override name = 'AuthFailure';
  constructor(readonly kind: AuthErrorKind, readonly retryAfterSeconds: number | null = null, message?: string) {
    super(message ?? kind);
  }
}

export interface WhoAmI {
  uid: string;
  isOwner: boolean;
}

/** Thin, testable boundary around Supabase Auth. Email OTP *code* only — no links, no passwords. */
export interface AuthGateway {
  currentUserId(): Promise<string | null>;
  requestCode(email: string): Promise<void>;
  verifyCode(email: string, code: string): Promise<string>;
  whoami(): Promise<WhoAmI>;
  signOut(): Promise<void>;
  onSignedOut(cb: () => void): () => void;
}

interface ErrLike {
  code?: string;
  status?: number;
  message?: string;
  name?: string;
}

/** Maps Supabase Auth errors (code / status / message) to the app's error kinds. */
export function mapAuthError(e: unknown): AuthFailure {
  if (e instanceof AuthFailure) return e;
  const err = (e ?? {}) as ErrLike;
  const code = err.code ?? '';
  const msg = (err.message ?? '').toLowerCase();
  if (err.name === 'AuthRetryableFetchError' || e instanceof TypeError || msg.includes('failed to fetch')) return new AuthFailure('offline');
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit' || err.status === 429) {
    const m = /(\d+)\s*seconds?/.exec(msg);
    return new AuthFailure('rate_limited', m ? Number(m[1]) : 60);
  }
  if (msg.includes('expired or is invalid')) return new AuthFailure('invalid_code');
  if (code === 'otp_expired' || msg.includes('expired')) return new AuthFailure('expired_code');
  if (code === 'signup_disabled' || code === 'otp_disabled' || code === 'user_not_found' || msg.includes('signups not allowed')) return new AuthFailure('not_allowed');
  if (code === 'email_address_invalid' || code === 'validation_failed') return new AuthFailure('invalid_email');
  if (code === 'invalid_credentials' || err.status === 401 || err.status === 403 || msg.includes('invalid')) return new AuthFailure('invalid_code');
  return new AuthFailure('unknown', null, err.message);
}

export class SupabaseAuthGateway implements AuthGateway {
  constructor(private readonly sb: ProClient) {}

  async currentUserId(): Promise<string | null> {
    const { data } = await this.sb.auth.getSession();
    return data.session?.user.id ?? null;
  }

  async requestCode(email: string): Promise<void> {
    const { error } = await this.sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
    if (error) throw mapAuthError(error);
  }

  async verifyCode(email: string, code: string): Promise<string> {
    const { data, error } = await this.sb.auth.verifyOtp({ email, token: code, type: 'email' });
    if (error) throw mapAuthError(error);
    const id = data.user?.id;
    if (!id) throw new AuthFailure('unknown');
    return id;
  }

  async whoami(): Promise<WhoAmI> {
    const { data, error } = await this.sb.rpc('whoami');
    if (error) throw mapAuthError(error);
    const d = data as { uid: string; is_owner: boolean };
    return { uid: d.uid, isOwner: d.is_owner === true };
  }

  async signOut(): Promise<void> {
    await this.sb.auth.signOut({ scope: 'local' });
  }

  onSignedOut(cb: () => void): () => void {
    const { data } = this.sb.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') cb();
    });
    return () => data.subscription.unsubscribe();
  }
}

export const AUTH_ERROR_TEXT: Record<AuthErrorKind, string> = {
  invalid_code: 'A kód hibás vagy lejárt. Ellenőrizd a számjegyeket, vagy kérj új kódot.',
  expired_code: 'A kód lejárt. Kérj új kódot.',
  rate_limited: 'Túl sok próbálkozás. Várj egy kicsit, majd próbáld újra.',
  not_allowed: 'Ehhez az e-mail-címhez nem tartozik belépési jogosultság.',
  offline: 'Nincs internetkapcsolat. A belépéshez kapcsolat szükséges.',
  invalid_email: 'Adj meg érvényes e-mail-címet.',
  unknown: 'A belépés most nem sikerült. Próbáld újra később.',
};
