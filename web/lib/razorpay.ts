// Razorpay REST calls and the refund worker.
import { adminDb, HttpError } from './server';

export async function razorpay(path: string, body?: unknown, headers: Record<string, string> = {}) {
  const key = process.env.RAZORPAY_KEY_ID, secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key || !secret) throw new HttpError(503, 'PAYMENTS_NOT_CONFIGURED');
  if (!key.startsWith('rzp_test_')) throw new HttpError(503, 'TEST_KEYS_ONLY');
  const res = await fetch('https://api.razorpay.com/v1' + path, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: 'Basic ' + Buffer.from(`${key}:${secret}`).toString('base64'), 'Content-Type': 'application/json', ...headers },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json?.error?.description ?? 'Razorpay error ' + res.status);
  return json;
}

type ProviderRefund = { id: string; status: 'pending' | 'processed' | 'failed'; notes?: { refund_id?: string } };

/** Sends every waiting refund to Razorpay. Safe to run at any time, by anyone on the server. */
export async function processRefunds() {
  const db = adminDb();
  const { data: claimed, error } = await db.rpc('claim_refunds', { p_limit: 100 });
  if (error) throw error;
  for (const r of claimed ?? []) {
    const record = (status: string, id: string | null, message: string | null) =>
      db.rpc('record_refund', { p_payment: r.payment_id, p_status: status, p_provider_refund: id, p_error: message });
    try {
      // 1. Was it already sent (for example, we timed out last time)?
      const list: ProviderRefund[] = (await razorpay(`/payments/${r.payment_id}/refunds`)).items;
      const mine = list.filter((x) => x.notes?.refund_id === r.id);
      let refund = mine.find((x) => x.status !== 'failed');
      // 2. If not, send it. The idempotency key stops a double refund.
      refund ??= (await razorpay(`/payments/${r.payment_id}/refund`,
        { amount: r.amount_paise, notes: { refund_id: r.id } },
        { 'X-Refund-Idempotency': `${r.id}-${mine.length}` })) as ProviderRefund;
      const status = refund.status === 'processed' ? 'succeeded' : refund.status === 'failed' ? 'failed' : 'processing';
      await record(status, refund.id, null);
    } catch (e) {
      await record('failed', null, e instanceof Error ? e.message : 'unknown error');
    }
  }
  return { processed: claimed?.length ?? 0 };
}
