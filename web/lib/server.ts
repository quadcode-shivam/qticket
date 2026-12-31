// Server code only (used by app/api). Holds the secret keys.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = () => process.env.NEXT_PUBLIC_SUPABASE_URL!;
const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

/** Full access: bypasses RLS. Use only after checking who is asking. */
export const adminDb = () => createClient(url(), process.env.SUPABASE_SERVICE_ROLE_KEY!, noSession);

export class HttpError extends Error { constructor(public status: number, message: string) { super(message); } }

/** Reads the caller's token. `db` acts as that user, so RLS applies. */
export async function requireUser(req: Request) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '');
  if (!token) throw new HttpError(401, 'SIGN_IN');
  const db: SupabaseClient = createClient(url(), process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { ...noSession, global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: { user } } = await db.auth.getUser(token);
  if (!user) throw new HttpError(401, 'SIGN_IN');
  const { data: profile } = await db.from('profiles').select('*').eq('id', user.id).single();
  if (!profile || profile.disabled) throw new HttpError(403, 'NOT_ALLOWED');
  return { user, profile, db };
}

/** Wraps a route so errors become clean JSON. */
export const route = (fn: (req: Request) => Promise<unknown>) => async (req: Request) => {
  try {
    return Response.json(await fn(req));
  } catch (e) {
    if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
    console.error(e);
    return Response.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
};
