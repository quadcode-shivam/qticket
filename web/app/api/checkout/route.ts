import { adminDb, HttpError, requireUser, route } from '@/lib/server';
import { razorpay } from '@/lib/razorpay';

// Creates the Razorpay order for a held booking. The amount always comes from the database.
export const POST = route(async (req) => {
  const { user, profile, db } = await requireUser(req);
  const { orderId } = await req.json();
  const { data: order } = await db.from('orders').select('*').eq('id', orderId).eq('buyer_id', user.id).single();
  if (!order) throw new HttpError(404, 'NOT_FOUND');
  if (order.status !== 'pending' || new Date(order.hold_expires_at) <= new Date()) throw new HttpError(409, 'HOLD_EXPIRED');

  let providerOrderId: string = order.provider_order_id;
  if (!providerOrderId) {
    const created = await razorpay('/orders', { amount: order.amount_paise, currency: 'INR', receipt: order.id });
    const admin = adminDb();
    await admin.from('orders').update({ provider_order_id: created.id }).eq('id', order.id).is('provider_order_id', null);
    const { data } = await admin.from('orders').select('provider_order_id').eq('id', order.id).single();
    providerOrderId = data!.provider_order_id;
  }
  return { keyId: process.env.RAZORPAY_KEY_ID, providerOrderId, amount: order.amount_paise, email: profile.email, name: profile.full_name };
});
