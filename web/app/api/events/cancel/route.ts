import { HttpError, requireUser, route } from '@/lib/server';
import { processRefunds } from '@/lib/razorpay';

export const POST = route(async (req) => {
  const { db } = await requireUser(req);
  const { eventId } = await req.json();
  // the database checks that the caller owns this event
  const { data, error } = await db.rpc('cancel_event', { p_event: eventId });
  if (error) throw new HttpError(403, 'NOT_ALLOWED');
  // the event is cancelled even if the payment provider is down; refunds stay queued
  await processRefunds().catch(console.error);
  return { refunds: data };
});
