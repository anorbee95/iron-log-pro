import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from '@/config/env';
import { AuthRequiredError, OfflineError, type PhotoStorage, type PullRow, type PushMutation, type PushResult, type RemoteAdapter } from '@/data/sync/types';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- untyped schema; rows are typed by types.gen.ts
export type ProClient = SupabaseClient<any, 'pro', 'pro'>;
let client: ProClient | null = null;

/** Single Supabase client using only the publishable key; data API pinned to schema `pro`. */
export function getSupabase(): ProClient | null {
  if (!env.isSupabaseConfigured || !env.supabaseUrl || !env.publishableKey) return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- see ProClient
  client ??= createClient<any, 'pro'>(env.supabaseUrl, env.publishableKey, {
    db: { schema: 'pro' },
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'ilp.auth', flowType: 'pkce' },
  });
  return client;
}

interface RpcError {
  code?: string;
  message?: string;
  status?: number;
}

function translate(error: RpcError | null, cause?: unknown): Error {
  if (cause instanceof TypeError || (typeof navigator !== 'undefined' && navigator.onLine === false)) return new OfflineError('network_unavailable');
  const msg = error?.message ?? 'unknown_error';
  if (error?.code === '42501' || error?.code === 'PGRST301' || /jwt|not_owner/i.test(msg)) return new AuthRequiredError(msg);
  return new Error(`sync_failed:${error?.code ?? ''}`);
}

const PHOTO_BUCKET = 'pro-photos';

export class SupabaseRemote implements RemoteAdapter {
  readonly photos: PhotoStorage;

  constructor(private readonly sb: ProClient) {
    // Owner-only storage policies key on the first path segment ({owner_id}/...); the bucket is private.
    const bucket = () => this.sb.storage.from(PHOTO_BUCKET);
    const check = (error: { message?: string } | null) => { if (error) throw translate({ message: error.message ?? 'storage_error' }); };
    this.photos = {
      upload: async (path, blob, contentType) => { const { error } = await bucket().upload(path, blob, { contentType, upsert: true }); check(error); },
      remove: async (path) => { const { error } = await bucket().remove([path]); check(error); },
      signedUrl: async (path, seconds) => { const { data, error } = await bucket().createSignedUrl(path, seconds); check(error); return data?.signedUrl ?? ''; },
    };
  }

  async push(mutations: PushMutation[]): Promise<PushResult[]> {
    try {
      const { data, error } = await this.sb.rpc('sync_push', { p_mutations: mutations });
      if (error) throw translate(error);
      return data as PushResult[];
    } catch (e) {
      throw e instanceof OfflineError || e instanceof AuthRequiredError || (e instanceof Error && e.message.startsWith('sync_failed')) ? e : translate(null, e);
    }
  }

  async pull(cursor: number, limit: number): Promise<PullRow[]> {
    try {
      const { data, error } = await this.sb.rpc('sync_pull', { p_cursor: cursor, p_limit: limit });
      if (error) throw translate(error);
      return (data as PullRow[]).map((r) => ({ ...r, seq: Number(r.seq) }));
    } catch (e) {
      throw e instanceof OfflineError || e instanceof AuthRequiredError || (e instanceof Error && e.message.startsWith('sync_failed')) ? e : translate(null, e);
    }
  }
}
