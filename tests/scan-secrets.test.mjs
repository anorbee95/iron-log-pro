// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { scanText } from '../scripts/scan-secrets.mjs';

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (role) => [b64({ alg: 'HS256', typ: 'JWT' }), b64({ role, iss: 'supabase' }), 'abcdefghijklmnop'].join('.');

describe('scan-secrets', () => {
  it('flags secret keys, private keys, DB URLs with passwords and non-anon JWTs', () => {
    expect(scanText('key=sb_' + 'secret_abcdefghijk').map((h) => h.rule)).toEqual(['supabase-secret-key']);
    expect(scanText('-----BEGIN ' + 'PRIVATE KEY-----').map((h) => h.rule)).toEqual(['private-key']);
    expect(scanText('postgres://' + 'postgres:hunter22@db.x.supabase.co:5432/postgres').map((h) => h.rule)).toEqual(['postgres-url-with-password']);
    expect(scanText(jwt('service' + '_role')).map((h) => h.rule)).toEqual(['service-role-jwt']);
  });

  it('allows publishable keys and anon JWTs', () => {
    expect(scanText('sb_publishable_abcdefghijk ' + jwt('anon'))).toEqual([]);
  });
});
