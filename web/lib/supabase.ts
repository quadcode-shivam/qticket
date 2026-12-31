'use client';
import { createClient } from '@supabase/supabase-js';

// Browser client: public anon key only. Row Level Security decides what it can see.
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://localhost:54321',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'missing-anon-key',
);

/** Call one of our own API routes as the signed-in user. */
export async function api<T = any>(path: string, body?: unknown, method = 'POST'): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const res = await fetch(path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` },
    body: JSON.stringify(body ?? {}),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? 'SERVER_ERROR');
  return json;
}
