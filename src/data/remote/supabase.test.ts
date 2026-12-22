import { SupabaseRemote, type ProClient } from '@/data/remote/supabase';
import { AuthRequiredError, OfflineError } from '@/data/sync/types';

function fakeClient(impl: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>) {
  const calls: [string, Record<string, unknown>][] = [];
  const client = { rpc: (fn: string, args: Record<string, unknown>) => { calls.push([fn, args]); return impl(fn, args); } } as unknown as ProClient;
  return { client, calls };
}

describe('SupabaseRemote', () => {
  it('calls the pro RPCs with the documented parameter names', async () => {
    const { client, calls } = fakeClient(async (fn) => ({ data: fn === 'sync_push' ? [] : [{ seq: '7', table_name: 'weight_entries', record: {} }], error: null }));
    const remote = new SupabaseRemote(client);
    await remote.push([]);
    const rows = await remote.pull(3, 100);
    expect(calls).toEqual([['sync_push', { p_mutations: [] }], ['sync_pull', { p_cursor: 3, p_limit: 100 }]]);
    expect(rows[0]?.seq).toBe(7);
  });

  it('translates network failures to OfflineError and permission errors to AuthRequiredError', async () => {
    const offline = new SupabaseRemote(fakeClient(async () => { throw new TypeError('Failed to fetch'); }).client);
    await expect(offline.push([])).rejects.toBeInstanceOf(OfflineError);
    const denied = new SupabaseRemote(fakeClient(async () => ({ data: null, error: { code: '42501', message: 'not_owner' } })).client);
    await expect(denied.pull(0, 10)).rejects.toBeInstanceOf(AuthRequiredError);
    const jwt = new SupabaseRemote(fakeClient(async () => ({ data: null, error: { code: 'PGRST301', message: 'JWT expired' } })).client);
    await expect(jwt.push([])).rejects.toBeInstanceOf(AuthRequiredError);
  });
});
