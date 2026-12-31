import { adminDb } from '@/lib/server';
import { processRefunds } from '@/lib/razorpay';
import { validSignature } from '@/lib/signature.mjs';

// Razorpay calls this. A non-2xx answer makes Razorpay send the event again later.
export async function POST(req: Request) {
  const raw = await req.text(); // the signature covers the exact bytes, so read text first
  if (!validSignature(raw, req.headers.get('x-razorpay-signature'), process.env.RAZORPAY_WEBHOOK_SECRET)) {
    return new Response('bad signature', { status: 401 });
  }
  const body = JSON.parse(raw);
  const db = adminDb();

  if (body.event === 'payment.captured') {
    const pay = body.payload.payment.entity;
    const { data, error } = await db.rpc('confirm_payment', {
      p_event_id: req.headers.get('x-razorpay-event-id') ?? 'payment_' + pay.id,
      p_provider_order: pay.order_id, p_payment: pay.id, p_amount: pay.amount,
    });
    if (error) {
      if (error.message.includes('UNKNOWN_ORDER')) return Response.json({ ignored: true });
      console.error(error);
      return new Response('try again', { status: 500 });
    }
    if (data === 'refund_required') await processRefunds().catch(console.error);
    return Response.json({ result: data });
  }

  if (body.event === 'refund.processed' || body.event === 'refund.failed') {
    const refund = body.payload.refund.entity;
    const { error } = await db.rpc('record_refund', {
      p_payment: refund.payment_id, p_status: body.event === 'refund.processed' ? 'succeeded' : 'failed',
      p_provider_refund: refund.id, p_error: null,
    });
    if (error) return new Response('try again', { status: 500 });
  }
  return Response.json({ ok: true });
}
