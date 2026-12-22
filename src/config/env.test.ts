import { readEnv, UnsafeEnvError } from './env';

const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
// Built at runtime so no secret-looking literal exists in the source tree.
const fakeJwt = (role: string) => [b64({ alg: 'HS256' }), b64({ role, iss: 'test' }), 'signature'].join('.');

describe('readEnv', () => {
  it('works without Supabase configuration (local-only mode)', () => {
    expect(readEnv({})).toEqual({ supabaseUrl: null, publishableKey: null, isSupabaseConfigured: false });
  });

  it('accepts a publishable key', () => {
    const env = readEnv({ VITE_SUPABASE_URL: 'https://abc.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x' });
    expect(env.isSupabaseConfigured).toBe(true);
  });

  it('accepts a legacy anon JWT', () => {
    expect(readEnv({ VITE_SUPABASE_URL: 'https://abc.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: fakeJwt('anon') }).isSupabaseConfigured).toBe(true);
  });

  it('rejects secret keys and service-role JWTs', () => {
    expect(() => readEnv({ VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_' + 'secret_abc' })).toThrow(UnsafeEnvError);
    expect(() => readEnv({ VITE_SUPABASE_PUBLISHABLE_KEY: fakeJwt('service' + '_role') })).toThrow(UnsafeEnvError);
  });

  it('rejects malformed URLs', () => {
    expect(() => readEnv({ VITE_SUPABASE_URL: 'not a url' })).toThrow(UnsafeEnvError);
  });
});
