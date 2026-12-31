import { adminDb, HttpError, requireUser, route } from '@/lib/server';

async function platformAdmin(req: Request) {
  const caller = await requireUser(req);
  if (caller.profile.role !== 'admin') throw new HttpError(403, 'NOT_ALLOWED');
  return caller;
}

async function newAccount(email: string, password: string, name: string) {
  const { data, error } = await adminDb().auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name } });
  if (error) throw new HttpError(409, 'EMAIL_IN_USE');
  return data.user.id;
}

// Create an organiser with its owner account, or (kind: 'user') a single account.
export const POST = route(async (req) => {
  await platformAdmin(req);
  const { kind, orgName, email, name, password, role, organiserId } = await req.json();
  const admin = adminDb();
  if (!email || String(password ?? '').length < 8) throw new HttpError(400, 'BAD_INPUT');
  if (kind === 'user') {
    if (!['buyer', 'staff', 'admin'].includes(role) || (role === 'staff' && !organiserId)) throw new HttpError(400, 'BAD_INPUT');
    const id = await newAccount(email, password, name);
    const { error } = await admin.from('profiles').update({ role, organiser_id: role === 'staff' ? organiserId : null }).eq('id', id);
    if (error) { await admin.auth.admin.deleteUser(id); throw new HttpError(400, 'BAD_INPUT'); }
    return { id };
  }
  if (!orgName) throw new HttpError(400, 'BAD_INPUT');
  const id = await newAccount(email, password, name);
  const { data: org, error } = await admin.from('organisers').insert({ name: orgName }).select('id').single();
  if (error) throw error;
  await admin.from('profiles').update({ role: 'organiser', organiser_id: org.id }).eq('id', id);
  return { id: org.id };
});

// Rename, disable or enable an account.
export const PATCH = route(async (req) => {
  const { user } = await platformAdmin(req);
  const { userId, disabled, name } = await req.json();
  if (userId === user.id && disabled) throw new HttpError(400, 'BAD_INPUT');
  const change: { disabled?: boolean; full_name?: string } = {};
  if (typeof disabled === 'boolean') change.disabled = disabled;
  if (typeof name === 'string') change.full_name = name.trim();
  await adminDb().from('profiles').update(change).eq('id', userId);
  return { ok: true };
});

// Delete an account that has no history. Accounts with bookings or scans are kept: disable them instead.
export const DELETE = route(async (req) => {
  const { user } = await platformAdmin(req);
  const { userId } = await req.json();
  if (userId === user.id) throw new HttpError(400, 'BAD_INPUT');
  const admin = adminDb();
  const { data: who } = await admin.from('profiles').select('role').eq('id', userId).single();
  if (!who) throw new HttpError(404, 'NOT_FOUND');
  if (who.role === 'organiser') throw new HttpError(409, 'DELETE_ORGANISER');
  const count = async (table: string, column: string) => (await admin.from(table).select('*', { count: 'exact', head: true }).eq(column, userId)).count ?? 0;
  if (await count('orders', 'buyer_id') || await count('scan_logs', 'staff_id') || await count('tickets', 'used_by')) throw new HttpError(409, 'HAS_HISTORY');
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) throw new HttpError(409, 'HAS_HISTORY');
  return { ok: true };
});
