import { adminDb, HttpError, requireUser, route } from '@/lib/server';

async function organiser(req: Request) {
  const caller = await requireUser(req);
  const { data: org } = await caller.db.rpc('my_org');
  if (!org) throw new HttpError(403, 'NOT_ALLOWED');
  return { ...caller, org: org as string };
}

async function assign(db: Awaited<ReturnType<typeof organiser>>['db'], staffId: string, eventId: string, gate: string) {
  const { data: owns } = await db.rpc('owns_event', { p_event: eventId });
  if (!owns) throw new HttpError(403, 'NOT_ALLOWED');
  const { error } = await adminDb().from('staff_events').upsert({ staff_id: staffId, event_id: eventId, gate: gate || 'Main' });
  if (error) throw error;
}

// Create a gate staff account for my organisation and give it one event.
export const POST = route(async (req) => {
  const { db, org } = await organiser(req);
  const { email, name, password, eventId, gate } = await req.json();
  if (!email || !name || String(password).length < 8) throw new HttpError(400, 'BAD_INPUT');
  if (eventId && !(await db.rpc('owns_event', { p_event: eventId })).data) throw new HttpError(403, 'NOT_ALLOWED');
  const admin = adminDb();
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name } });
  if (error) throw new HttpError(409, 'EMAIL_IN_USE');
  await admin.from('profiles').update({ role: 'staff', organiser_id: org }).eq('id', data.user.id);
  if (eventId) await assign(db, data.user.id, eventId, gate);
  return { id: data.user.id };
});

// Enable, disable or assign one of MY staff.
export const PATCH = route(async (req) => {
  const { db, org } = await organiser(req);
  const { staffId, disabled, eventId, gate } = await req.json();
  const admin = adminDb();
  const { data: staff } = await admin.from('profiles').select('id').eq('id', staffId).eq('role', 'staff').eq('organiser_id', org).single();
  if (!staff) throw new HttpError(404, 'NOT_FOUND');
  if (typeof disabled === 'boolean') await admin.from('profiles').update({ disabled }).eq('id', staffId);
  if (eventId) await assign(db, staffId, eventId, gate);
  return { ok: true };
});
