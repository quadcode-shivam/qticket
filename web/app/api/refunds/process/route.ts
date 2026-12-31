import { HttpError, requireUser, route } from '@/lib/server';
import { processRefunds } from '@/lib/razorpay';

// "Retry refunds" button (organiser or admin).
export const POST = route(async (req) => {
  const { profile } = await requireUser(req);
  if (!['organiser', 'admin'].includes(profile.role)) throw new HttpError(403, 'NOT_ALLOWED');
  return processRefunds();
});

// Daily safety net (Vercel cron sends the secret).
export const GET = route(async (req) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) throw new HttpError(401, 'NOT_ALLOWED');
  return processRefunds();
});
