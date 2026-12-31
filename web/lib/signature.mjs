import { createHmac, timingSafeEqual } from 'node:crypto';

// Razorpay signs the raw request body with the webhook secret (HMAC SHA-256, hex).
export function validSignature(rawBody, signature, secret) {
  if (!signature || !secret) return false;
  const expected = Buffer.from(createHmac('sha256', secret).update(rawBody).digest('hex'));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
