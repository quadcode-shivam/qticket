import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';

const url = process.env.DATABASE_URL;
const admin = new pg.Pool({ connectionString: url, max: 5 });   // superuser: setup and checks
const app = new pg.Pool({ connectionString: url, max: 150 });   // acts like the web app

// run queries exactly like Supabase does: a role plus the user's id
async function as(userId, sql, params = [], role = 'authenticated') {
  const c = await app.connect();
  try {
    await c.query('begin');
    await c.query(`set local role ${role}`);
    await c.query("select set_config('request.jwt.claim.sub', $1, true)", [userId ?? '']);
    const r = await c.query(sql, params);
    await c.query('commit');
    return r.rows;
  } catch (e) { await c.query('rollback'); throw e; }
  finally { c.release(); }
}
const server = (sql, params) => as(null, sql, params, 'service_role');
const one = async (sql, params) => (await admin.query(sql, params)).rows[0];

async function user(role, org = null) {
  const email = `${role}-${Math.random().toString(36).slice(2)}@test.local`;
  const { id } = await one('insert into auth.users (email) values ($1) returning id', [email]);
  await admin.query('update profiles set role = $2, organiser_id = $3, full_name = $4 where id = $1', [id, role, org, role]);
  return id;
}
async function organiser() {
  const { id } = await one("insert into organisers (name) values ('Org') returning id");
  return { org: id, owner: await user('organiser', id) };
}
async function liveEvent(o, seatsPerRow = 10) {
  const data = { title: 'Test Night', venue: 'Hall', starts_at: new Date(Date.now() + 864e5).toISOString(),
    tiers: [{ name: 'Gold', price_paise: 50000, row_count: 1, seats_per_row: seatsPerRow }] };
  const [{ id }] = await as(o.owner, 'select create_event($1) id', [data]);
  await as(o.owner, 'select publish_event($1)', [id]);
  const seats = (await admin.query('select id from seats where event_id = $1 order by seat_no', [id])).rows.map(r => r.id);
  return { id, seats };
}
const hold = async (buyer, ev, seats) => (await as(buyer, 'select * from hold_seats($1, $2)', [ev.id, seats]))[0];
// what the checkout API does after creating the Razorpay order
const attach = async (order) => { const p = 'order_' + order.id;
  await server('update orders set provider_order_id = $2 where id = $1', [order.id, p]); return p; };
const pay = async (eventId, providerOrder, payment, amount) =>
  (await server('select confirm_payment($1,$2,$3,$4) r', [eventId, providerOrder, payment, amount]))[0].r;
const expire = (orderId) => admin.query(`with o as (update orders set hold_expires_at = now() - interval '1 second' where id = $1 returning id)
  update seats set held_until = now() - interval '1 second' where hold_order_id in (select id from o)`, [orderId]);
const scan = async (staff, ev, code) => (await as(staff, 'select scan_ticket($1,$2) r', [ev.id, code]))[0].r;
const codes = async (buyer) => (await as(buyer, 'select * from my_tickets()')).map(t => t.code);

let A, B;
before(async () => { A = await organiser(); B = await organiser(); });
after(async () => { await app.end(); await admin.end(); });

test('100 buyers try for one seat: exactly one gets it', async () => {
  const ev = await liveEvent(A);
  const buyers = [];
  for (let i = 0; i < 100; i++) buyers.push(await user('buyer'));
  const results = await Promise.allSettled(buyers.map(b => hold(b, ev, [ev.seats[0]])));
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
  assert.equal(results.filter(r => r.status === 'rejected' && /SEAT_TAKEN/.test(r.reason.message)).length, 99);
});

test('a hold is all or nothing and ends after 5 minutes', async () => {
  const ev = await liveEvent(A);
  const [x, y] = [await user('buyer'), await user('buyer')];
  const order = await hold(x, ev, [ev.seats[0]]);
  const mins = (new Date(order.hold_expires_at) - Date.now()) / 60000;
  assert.ok(mins > 4.9 && mins <= 5.01);
  await assert.rejects(hold(y, ev, [ev.seats[0], ev.seats[1]]), /SEAT_TAKEN/);
  assert.equal((await one('select status from seats where id = $1', [ev.seats[1]])).status, 'available');
  await expire(order.id);
  await hold(y, ev, [ev.seats[0]]);
});

test('the same webhook sent many times creates one ticket per seat', async () => {
  const ev = await liveEvent(A);
  const buyer = await user('buyer');
  const order = await hold(buyer, ev, [ev.seats[0], ev.seats[1]]);
  const p = await attach(order);
  const results = await Promise.all(Array.from({ length: 10 }, () => pay('evt_1' + order.id, p, 'pay_' + order.id, 100000)));
  assert.equal(results.filter(r => r === 'confirmed').length, 1);
  // same payment reported again under a new event id
  assert.equal(await pay('evt_2' + order.id, p, 'pay_' + order.id, 100000), 'already_processed');
  assert.equal((await codes(buyer)).length, 2);
});

test('late webhook: honoured if the seat is free, refunded if someone else has it', async () => {
  const ev = await liveEvent(A);
  const [x, y] = [await user('buyer'), await user('buyer')];
  const late = await hold(x, ev, [ev.seats[0]]); const pl = await attach(late); await expire(late.id);
  assert.equal(await pay('e-late' + late.id, pl, 'pay_l' + late.id, 50000), 'confirmed');

  const lost = await hold(x, ev, [ev.seats[1]]); const p2 = await attach(lost); await expire(lost.id);
  const winner = await hold(y, ev, [ev.seats[1]]); const p3 = await attach(winner);
  assert.equal(await pay('e-w' + winner.id, p3, 'pay_w' + winner.id, 50000), 'confirmed');
  assert.equal(await pay('e-l' + lost.id, p2, 'pay_x' + lost.id, 50000), 'refund_required');
  assert.equal((await one('select reason from refunds where payment_id = $1', ['pay_x' + lost.id])).reason, 'seats_gone');
  assert.equal((await one("select count(*)::int n from tickets where seat_id = $1 and status <> 'void'", [ev.seats[1]])).n, 1);
});

test('two staff scan one QR at the same moment: one valid, one already used', async () => {
  const ev = await liveEvent(A);
  const buyer = await user('buyer');
  const order = await hold(buyer, ev, [ev.seats[0]]);
  await pay('s' + order.id, await attach(order), 'pay_s' + order.id, 50000);
  const [code] = await codes(buyer);
  const staff = [await user('staff', A.org), await user('staff', A.org)];
  for (const s of staff) await admin.query('insert into staff_events (staff_id, event_id) values ($1,$2)', [s, ev.id]);
  const results = await Promise.all(staff.map(s => scan(s, ev, code)));
  assert.deepEqual(results.map(r => r.result).sort(), ['already_used', 'valid']);
  assert.equal((await scan(staff[0], ev, 'forged-code')).result, 'invalid');
  const other = await liveEvent(A);
  await assert.rejects(scan(staff[0], other, code), /NOT_ASSIGNED/);
});

test('cancel refunds every buyer and totals still match', async () => {
  const o = await organiser();
  const ev = await liveEvent(o);
  const paid = [];
  for (let i = 0; i < 3; i++) {
    const b = await user('buyer');
    const order = await hold(b, ev, [ev.seats[i]]);
    await pay('c' + order.id, await attach(order), 'pay_c' + order.id, 50000);
    paid.push({ b, order });
  }
  assert.equal((await as(o.owner, 'select cancel_event($1) n', [ev.id]))[0].n, 3);
  assert.equal((await as(o.owner, 'select cancel_event($1) n', [ev.id]))[0].n, 0);   // twice is harmless

  const claimed = await server('select * from claim_refunds(50)');
  const mine = claimed.filter(r => paid.some(p => p.order.id === r.order_id));
  assert.equal(mine.length, 3);
  await server('select record_refund($1,$2,$3,$4)', [mine[0].payment_id, 'failed', null, 'bank down']);
  await server('select record_refund($1,$2,$3)', [mine[1].payment_id, 'succeeded', 'rfnd_1']);
  await server('select record_refund($1,$2,$3)', [mine[2].payment_id, 'succeeded', 'rfnd_2']);
  let [s] = await as(o.owner, 'select * from event_sales()');
  assert.deepEqual([s.gross_paise, s.refunded_paise, s.pending_refund_paise, s.net_paise], ['150000','100000','50000','50000']);

  const retry = (await server('select * from claim_refunds(50)')).find(r => r.id === mine[0].id);
  await server('select record_refund($1,$2,$3)', [retry.payment_id, 'succeeded', 'rfnd_3']);
  [s] = await as(o.owner, 'select * from event_sales()');
  assert.deepEqual([s.gross_paise, s.refunded_paise, s.net_paise], ['150000','150000','0']);
  assert.deepEqual(await codes(paid[0].b), [null]);   // void ticket shows no QR
});

test('payment that arrives after cancellation is refunded', async () => {
  const ev = await liveEvent(A);
  const b = await user('buyer');
  const order = await hold(b, ev, [ev.seats[0]]);
  const p = await attach(order);
  await as(A.owner, 'select cancel_event($1)', [ev.id]);
  assert.equal(await pay('z' + order.id, p, 'pay_z' + order.id, 50000), 'refund_required');
  assert.equal((await codes(b)).length, 0);
});

test('organiser B cannot read or change organiser A data', async () => {
  const ev = await liveEvent(A);
  const buyer = await user('buyer');
  const order = await hold(buyer, ev, [ev.seats[0]]);
  await pay('t' + order.id, await attach(order), 'pay_t' + order.id, 50000);
  const staff = await user('staff', A.org);
  await admin.query('insert into staff_events (staff_id, event_id) values ($1,$2)', [staff, ev.id]);

  for (const table of ['orders', 'tickets', 'staff_events'])
    assert.equal((await as(B.owner, `select 1 from ${table} where event_id = $1`, [ev.id])).length, 0, table);
  assert.equal((await as(B.owner, 'select 1 from profiles where id in ($1,$2)', [staff, buyer])).length, 0);
  assert.ok(!(await as(B.owner, 'select * from event_sales()')).some(s => s.event_id === ev.id));
  assert.equal((await as(B.owner, "update events set title = 'Hacked' where id = $1 returning id", [ev.id])).length, 0);
  await assert.rejects(as(B.owner, 'select cancel_event($1)', [ev.id]), /NOT_ALLOWED/);
  assert.equal((await as(A.owner, 'select 1 from orders where event_id = $1', [ev.id])).length, 1);
});

test('browser users cannot fake payments, read QR codes or promote themselves', async () => {
  const buyer = await user('buyer');
  await assert.rejects(as(buyer, "select confirm_payment('a','b','c',1)"), /permission denied/);
  await assert.rejects(as(A.owner, 'select code from tickets'), /permission denied/);
  await assert.rejects(as(buyer, "update profiles set role = 'admin' where id = $1", [buyer]), /permission denied/);
  await assert.rejects(as(buyer, "update orders set status = 'paid'"), /permission denied/);
  await assert.rejects(as(buyer, "update seats set status = 'sold'"), /permission denied/);
  await assert.rejects(as(null, 'select * from orders', [], 'anon'), /permission denied/);
});

test('a visitor without login can browse live events and seats, but not drafts', async () => {
  const ev = await liveEvent(A);
  const anon = (sql, params) => as(null, sql, params, 'anon');
  assert.equal((await anon('select id from events where id = $1', [ev.id])).length, 1);
  assert.equal((await anon('select id from tiers where event_id = $1', [ev.id])).length, 1);
  assert.equal((await anon('select id, status from seats where event_id = $1', [ev.id])).length, 10);
  await admin.query("update events set status = 'draft' where id = $1", [ev.id]);
  assert.equal((await anon('select id from events where id = $1', [ev.id])).length, 0);
  assert.equal((await anon('select id, status from seats where event_id = $1', [ev.id])).length, 0);
});

test('gate numbers are only for assigned staff', async () => {
  const ev = await liveEvent(A);
  const mine = await user('staff', A.org), stranger = await user('staff', B.org);
  await admin.query('insert into staff_events (staff_id, event_id) values ($1,$2)', [mine, ev.id]);
  const [{ r }] = await as(mine, 'select gate_stats($1) r', [ev.id]);
  assert.deepEqual(r, { sold: 0, checked_in: 0 });
  await assert.rejects(as(stranger, 'select gate_stats($1)', [ev.id]), /NOT_ASSIGNED/);
});

test('a shared ticket link shows one ticket, only its owner controls it, and it stops when switched off', async () => {
  const o = await organiser(); const ev = await liveEvent(o); const buyer = await user('buyer'); const other = await user('buyer');
  const order = await hold(buyer, ev, ev.seats.slice(0, 1).map((s) => s.id ?? s));
  await attach(order); await pay('evt_share_' + order.id, 'order_' + order.id, 'pay_share_' + order.id, order.amount_paise);
  const [{ ticket_id }] = await as(buyer, 'select ticket_id from my_tickets()');
  await assert.rejects(as(other, 'select share_ticket($1)', [ticket_id]), /NOT_ALLOWED/);
  const [{ t }] = await as(buyer, 'select share_ticket($1) t', [ticket_id]);
  const open = async (token) => (await as(null, 'select shared_ticket($1) r', [token], 'anon'))[0].r;
  const seen = await open(t);
  assert.equal(seen.status, 'valid'); assert.ok(seen.code); assert.equal(seen.email, undefined); assert.equal(seen.holder, undefined);
  await assert.rejects(as(buyer, 'select share_token from tickets'), /permission denied/);
  await assert.rejects(as(other, 'select unshare_ticket($1)', [ticket_id]), /NOT_ALLOWED/);
  await as(buyer, 'select unshare_ticket($1)', [ticket_id]);
  assert.equal(await open(t), null);
});

test('admin manages organisers and events, and nothing with sales can be deleted', async () => {
  const boss = await user('admin'); const o = await organiser(); const ev = await liveEvent(o); const buyer = await user('buyer');
  const order = await hold(buyer, ev, ev.seats.slice(0, 1).map((s) => s.id ?? s));
  await assert.rejects(as(o.owner, 'select delete_event($1)', [ev.id]), /HAS_BOOKINGS/);
  await assert.rejects(as(boss, 'select delete_event($1)', [ev.id]), /HAS_BOOKINGS/);
  const orgId = (await one('select organiser_id from events where id = $1', [ev.id])).organiser_id;
  await assert.rejects(as(boss, 'select admin_delete_organiser($1)', [orgId]), /HAS_EVENTS/);
  await assert.rejects(as(o.owner, "select admin_rename_organiser($1, 'Mine')", [orgId]), /NOT_ALLOWED/);
  await assert.rejects(as(buyer, 'select delete_event($1)', [ev.id]), /NOT_ALLOWED/);
  const empty = await liveEvent(o);
  await as(o.owner, 'select delete_event($1)', [empty.id]);
  assert.equal(await one('select 1 from events where id = $1', [empty.id]), undefined);
  assert.ok(order.id);
});
