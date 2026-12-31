import { adminDb, HttpError, requireUser, route } from '@/lib/server';

async function platformAdmin(req: Request) {
  const caller = await requireUser(req);
  if (caller.profile.role !== 'admin') throw new HttpError(403, 'NOT_ALLOWED');
  return caller;
}

// Create an organiser with its owner account.
export const POST = route(async (req) => {
  await platformAdmin(req);
  const { orgName, email, name, password } = await req.json();
  if (!orgName || !email || String(password).length < 8) throw new HttpError(400, 'BAD_INPUT');
  const admin = adminDb();
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name } });
  if (error) throw new HttpError(409, 'EMAIL_IN_USE');
  const { data: org, error: orgError } = await admin.from('organisers').insert({ name: orgName }).select('id').single();
  if (orgError) throw orgError;
  await admin.from('profiles').update({ role: 'organiser', organiser_id: org.id }).eq('id', data.user.id);
  return { id: org.id };
});

// Suspend or restore a user.
export const PATCH = route(async (req) => {
  const { user } = await platformAdmin(req);
  const { userId, disabled } = await req.json();
  if (userId === user.id) throw new HttpError(400, 'BAD_INPUT');
  await adminDb().from('profiles').update({ disabled: !!disabled }).eq('id', userId);
  return { ok: true };
});
