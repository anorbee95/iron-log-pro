import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { enableLock, isLockSupported, LOCK_KEY, unlock, userVerified, type LockEnvironment } from '@/app/lock/device-lock';
import { LockGate } from '@/app/lock/LockGate';

const authData = (flags: number) => {
  const a = new Uint8Array(37);
  a[32] = flags;
  return a.buffer;
};

function env(over: Partial<LockEnvironment> = {}, flags = 0x05): LockEnvironment {
  const store = new Map<string, string>();
  const rawId = new Uint8Array([1, 2, 3, 4]).buffer;
  return {
    rpId: 'localhost',
    random: (n) => new Uint8Array(n),
    storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => { store.set(k, v); }, removeItem: (k) => { store.delete(k); } },
    isUvpaaAvailable: async () => true,
    credentials: {
      create: async () => ({ rawId }) as unknown as Credential,
      get: async () => ({ rawId, response: { authenticatorData: authData(flags) } }) as unknown as Credential,
    },
    ...over,
  };
}

describe('device lock', () => {
  it('reads the user-verified flag from authenticator data', () => {
    expect(userVerified(authData(0x05))).toBe(true);
    expect(userVerified(authData(0x01))).toBe(false);
    expect(userVerified(new ArrayBuffer(10))).toBe(false);
  });

  it('is unavailable without a user-verifying platform authenticator (no fake biometrics)', async () => {
    expect(await isLockSupported(env({ isUvpaaAvailable: async () => false }))).toBe(false);
    const e = env({ credentials: undefined });
    expect(await isLockSupported(e)).toBe(false);
    await expect(enableLock(e)).rejects.toThrow('unsupported');
  });

  it('unlocks only with a verified assertion for the registered credential', async () => {
    const e = env();
    const config = await enableLock(e);
    expect(e.storage.getItem(LOCK_KEY)).not.toBeNull();
    expect(await unlock(e, config)).toBe(true);
    expect(await unlock(env({}, 0x01), config)).toBe(false);
    expect(await unlock(env({ credentials: { create: async () => null, get: async () => { throw new DOMException('NotAllowedError'); } } }), config)).toBe(false);
  });

  it('renders nothing of the app while locked', async () => {
    const e = env();
    await enableLock(e);
    render(<LockGate env={e}><p>Testsúly napló</p></LockGate>);
    expect(screen.queryByText('Testsúly napló')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Feloldás' }));
    expect(await screen.findByText('Testsúly napló')).toBeInTheDocument();
  });
});
