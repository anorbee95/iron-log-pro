import { z } from 'zod';

export interface AppEnv {
  supabaseUrl: string | null;
  publishableKey: string | null;
  isSupabaseConfigured: boolean;
}

export class UnsafeEnvError extends Error {
  override name = 'UnsafeEnvError';
}

const rawSchema = z.object({
  VITE_SUPABASE_URL: z.string().trim().optional(),
  VITE_SUPABASE_PUBLISHABLE_KEY: z.string().trim().optional(),
});

function decodeJwtRole(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[1]) return null;
  try {
    const json = atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'));
    const payload: unknown = JSON.parse(json);
    if (payload && typeof payload === 'object' && 'role' in payload && typeof payload.role === 'string') return payload.role;
  } catch {
    return null;
  }
  return null;
}

/**
 * Reads the public client configuration. Throws if a secret key was put into a frontend variable,
 * so a misconfigured build fails loudly instead of shipping a secret.
 */
export function readEnv(raw: Record<string, unknown>): AppEnv {
  const parsed = rawSchema.parse(raw);
  const url = parsed.VITE_SUPABASE_URL || null;
  const key = parsed.VITE_SUPABASE_PUBLISHABLE_KEY || null;
  if (key) {
    if (key.startsWith('sb_secret_')) throw new UnsafeEnvError('A secret key must never be used in the frontend.');
    const role = decodeJwtRole(key);
    if (role && role !== 'anon') throw new UnsafeEnvError(`A JWT with role "${role}" must never be used in the frontend.`);
  }
  if (url) {
    const u = z.url({ protocol: /^https?$/ }).safeParse(url);
    if (!u.success) throw new UnsafeEnvError('VITE_SUPABASE_URL is not a valid http(s) URL.');
  }
  return { supabaseUrl: url, publishableKey: key, isSupabaseConfigured: Boolean(url && key) };
}

export const env: AppEnv = readEnv(import.meta.env);
