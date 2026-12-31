import { adminDb, HttpError, requireUser, route } from '@/lib/server';
import { processRefunds, razorpay } from '@/lib/razorpay';

// Backup for a delayed or lost webhook: ask Razorpay directly (never trust the browser).
export const POST = route(async (req) => {
  const { user, db } = await requireUser(req);
  const { orderId } = await req.json();
  const { data: order } = await db.from('orders').select('*').eq('id', orderId).eq('buyer_id', user.id).single();
  if (!order) throw new HttpError(404, 'NOT_FOUND');
  if (order.provider_order_id && !order.provider_payment_id) {
    const { items } = await razorpay(`/orders/${order.provider_order_id}/payments`);
    const paid = items.find((p: { status: string }) => p.status === 'captured');
    if (paid) {
      const { data, error } = await adminDb().rpc('confirm_payment',
        { p_event_id: 'check_' + paid.id, p_provider_order: order.provider_order_id, p_payment: paid.id, p_amount: paid.amount });
      if (error) throw error;
      if (data === 'refund_required') await processRefunds();
    }
  }
  return { ok: true };
});
