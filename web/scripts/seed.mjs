// Creates demo logins and events. Safe to run again: existing accounts and events are reused.
// Usage: put the values in web/.env.local, then `npm run seed`.
import { createClient } from '@supabase/supabase-js';
import { existsSync, readFileSync } from 'node:fs';

if (existsSync('.env.local')) {
  for (const line of readFileSync('.env.local', 'utf8').split('\n')) {
    const [, key, value] = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/) ?? [];
    if (key) process.env[key] ??= value;
  }
}
const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_ANON_KEY: anon, SUPABASE_SERVICE_ROLE_KEY: service, SEED_PASSWORD: password } = process.env;
if (!url || !anon || !service || !password || password.length < 8) {
  console.error('Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY and SEED_PASSWORD (8+ characters).');
  process.exit(1);
}
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, service, options);
const ok = ({ data, error }) => { if (error) throw error; return data; };

async function account(email, name, role, organiserId = null) {
  let profile = ok(await admin.from('profiles').select('id').eq('email', email).maybeSingle());
  if (!profile) profile = ok(await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name } })).user;
  ok(await admin.from('profiles').update({ role, organiser_id: organiserId }).eq('id', profile.id));
  return profile.id;
}
async function organiser(name) {
  const found = ok(await admin.from('organisers').select('id').eq('name', name).maybeSingle());
  return found?.id ?? ok(await admin.from('organisers').insert({ name }).select('id').single()).id;
}

const inDays = (days) => new Date(Date.now() + days * 86400000).toISOString();
const tier = (name, rupees, rows, seats) => ({ name, price_paise: rupees * 100, row_count: rows, seats_per_row: seats });

async function events(email, list) {
  const db = createClient(url, anon, options);
  ok(await db.auth.signInWithPassword({ email, password }));
  const ids = [];
  for (const e of list) {
    const found = ok(await admin.from('events').select('id').eq('title', e.title).maybeSingle());
    if (found) { ids.push(found.id); continue; }
    const id = ok(await db.rpc('create_event', { p: e }));
    ok(await db.rpc('publish_event', { p_event: id }));
    ids.push(id);
  }
  return ids;
}

const apex = await organiser('Apex Events');
const echo = await organiser('Echo Live');
await account('admin@qticket.demo', 'Platform Admin', 'admin');
await account('organiser@qticket.demo', 'Priya Sharma', 'organiser', apex);
await account('organiser2@qticket.demo', 'Rahul Verma', 'organiser', echo);
const staff = await account('staff@qticket.demo', 'Jordan Lee', 'staff', apex);
const staff2 = await account('staff2@qticket.demo', 'Meera Nair', 'staff', echo);
await account('buyer@qticket.demo', 'Alex Mercer', 'buyer');

const base = (title, category, venue, city, photo, days, tiers) =>
  ({ title, category, venue, city, image_url: `/photos/${photo}.jpg`, starts_at: inDays(days), tiers, description: `${title} at ${venue}. Reserved seating, gates open one hour before the show.` });
const mine = await events('organiser@qticket.demo', [
  base('Neon Horizons Festival', 'Music', 'Metropolis Arena', 'Mumbai', 'neon', 30, [tier('VIP', 2499, 3, 14), tier('Premium', 1499, 4, 14), tier('General', 799, 5, 14)]),
  base('Synthwave Nights', 'Music', 'Electric Docks', 'Bengaluru', 'synth', 45, [tier('Premium', 1299, 2, 12), tier('General', 699, 5, 12)]),
  base('City Champions Cup Final', 'Sports', 'Northgate Stadium', 'Ahmedabad', 'cup', 60, [tier('Stand A', 999, 6, 20), tier('Stand B', 499, 6, 20)]),
]);
const theirs = await events('organiser2@qticket.demo', [
  base('Metropolis Jazz Evening', 'Music', 'The Glasshouse', 'Pune', 'jazz', 25, [tier('Table', 1999, 2, 8), tier('General', 899, 4, 12)]),
  base('Underground Sounds', 'Music', 'Vault 8', 'Delhi', 'under', 40, [tier('General', 599, 6, 10)]),
]);
// Thirty more events, shared between the two organisers. Each has its own poster.
const extra = JSON.parse(readFileSync('scripts/demo-events.json', 'utf8')).map((e) => ({
  title: e.title, category: e.category, venue: e.venue, city: e.city, image_url: `/posters/${e.poster}.svg`, starts_at: inDays(e.days),
  description: `${e.title} at ${e.venue}, ${e.city}. Reserved seating, gates open one hour before the show.`,
  tiers: [tier('Premium', e.top, 2, 10), tier('General', e.base, 4, 10)],
}));
mine.push(...await events('organiser@qticket.demo', extra.filter((_, i) => i % 2 === 0)));
theirs.push(...await events('organiser2@qticket.demo', extra.filter((_, i) => i % 2 === 1)));
for (const [staffId, ids] of [[staff, mine], [staff2, theirs]]) {
  for (const event_id of ids) ok(await admin.from('staff_events').upsert({ staff_id: staffId, event_id, gate: 'Gate 1' }));
}
console.log('Demo data ready. Logins (password = SEED_PASSWORD):\n  admin@, organiser@, organiser2@, staff@, staff2@, buyer@  qticket.demo');
