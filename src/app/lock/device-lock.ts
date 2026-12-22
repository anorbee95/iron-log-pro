// Optional device-bound app lock (ILP-02-03) using a platform authenticator with *user verification*
// (Face ID / Touch ID / device PIN) via WebAuthn. It hides the UI on this device only; it is not a
// replacement for RLS or for OS-level encryption, and it never fakes biometrics.

export const LOCK_KEY = 'ilp.lock.v1';

export interface LockConfig {
  credentialId: string;
  enabledAt: string;
  /** Re-lock after the app was in the background this long. */
  relockAfterSeconds: number;
}

type Creds = Pick<CredentialsContainer, 'create' | 'get'>;

export interface LockEnvironment {
  credentials?: Creds | undefined;
  isUvpaaAvailable?: (() => Promise<boolean>) | undefined;
  rpId: string;
  random: (n: number) => Uint8Array;
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
}

export function browserLockEnvironment(): LockEnvironment {
  const pk = typeof window !== 'undefined' ? window.PublicKeyCredential : undefined;
  return {
    credentials: typeof navigator !== 'undefined' && navigator.credentials ? navigator.credentials : undefined,
    isUvpaaAvailable: pk?.isUserVerifyingPlatformAuthenticatorAvailable ? () => pk.isUserVerifyingPlatformAuthenticatorAvailable() : undefined,
    rpId: location.hostname,
    random: (n) => crypto.getRandomValues(new Uint8Array(n)),
    storage: localStorage,
  };
}

const b64url = (buf: ArrayBuffer | Uint8Array) => {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  bytes.forEach((b) => { s += String.fromCharCode(b); });
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** Authenticator data flags byte (offset 32): bit 0 = user present, bit 2 = user verified. */
export function userVerified(authenticatorData: ArrayBuffer): boolean {
  const view = new Uint8Array(authenticatorData);
  const flags = view.length > 32 ? (view[32] ?? 0) : 0;
  return (flags & 0x01) !== 0 && (flags & 0x04) !== 0;
}

export async function isLockSupported(env: LockEnvironment): Promise<boolean> {
  if (!env.credentials || !env.isUvpaaAvailable) return false;
  try {
    return await env.isUvpaaAvailable();
  } catch {
    return false;
  }
}

export function readLockConfig(env: Pick<LockEnvironment, 'storage'>): LockConfig | null {
  try {
    const raw = JSON.parse(env.storage.getItem(LOCK_KEY) ?? 'null') as LockConfig | null;
    return raw && typeof raw.credentialId === 'string' ? raw : null;
  } catch {
    return null;
  }
}

export class LockError extends Error {
  override name = 'LockError';
}

/** Registers a platform credential that requires user verification and enables the lock. */
export async function enableLock(env: LockEnvironment, relockAfterSeconds = 60): Promise<LockConfig> {
  if (!(await isLockSupported(env)) || !env.credentials) throw new LockError('unsupported');
  const cred = (await env.credentials.create({
    publicKey: {
      challenge: env.random(32) as BufferSource,
      rp: { id: env.rpId, name: 'Iron Log Pro' },
      user: { id: env.random(16) as BufferSource, name: 'iron-log-pro', displayName: 'Iron Log Pro' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
      timeout: 60_000,
      attestation: 'none',
    },
  })) as PublicKeyCredential | null;
  if (!cred) throw new LockError('cancelled');
  const config: LockConfig = { credentialId: b64url(cred.rawId), enabledAt: new Date().toISOString(), relockAfterSeconds };
  env.storage.setItem(LOCK_KEY, JSON.stringify(config));
  return config;
}

/** Asks the platform authenticator; resolves true only when the user was actually verified. */
export async function unlock(env: LockEnvironment, config: LockConfig): Promise<boolean> {
  if (!env.credentials) return false;
  try {
    const assertion = (await env.credentials.get({
      publicKey: {
        challenge: env.random(32) as BufferSource,
        rpId: env.rpId,
        allowCredentials: [{ type: 'public-key', id: fromB64url(config.credentialId) as BufferSource }],
        userVerification: 'required',
        timeout: 60_000,
      },
    })) as PublicKeyCredential | null;
    if (!assertion) return false;
    const response = assertion.response as AuthenticatorAssertionResponse;
    return b64url(assertion.rawId) === config.credentialId && userVerified(response.authenticatorData);
  } catch {
    return false;
  }
}

export function disableLock(env: Pick<LockEnvironment, 'storage'>): void {
  env.storage.removeItem(LOCK_KEY);
}
