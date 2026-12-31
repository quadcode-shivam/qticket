export const money = (paise: number) => '₹' + (paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 });
export const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });
/** YYYY-MM-DD in Indian time, for tables, filters and CSV. */
export const isoDay = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
export const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' });
export const ref = (id: string) => 'QT-' + id.slice(0, 8).toUpperCase();

const messages: Record<string, string> = {
  SEAT_TAKEN: 'Someone else just took one of those seats. Please pick again.',
  SEAT_LIMIT: 'You can book 1 to 6 seats at a time.',
  EVENT_NOT_ON_SALE: 'This event is not on sale.',
  BUYERS_ONLY: 'Sign in with a buyer account to book tickets.',
  HOLD_EXPIRED: 'Your 5 minute hold has ended. Choose your seats again.',
  NOT_ALLOWED: 'You do not have access to do that.',
  DATE_IN_PAST: 'The event date must be in the future.',
  TIERS_REQUIRED: 'Add 1 to 5 ticket tiers.',
  EMAIL_IN_USE: 'That email already has an account.',
  BAD_INPUT: 'Check the fields. Passwords need at least 8 characters.',
  SIGN_IN: 'Please sign in again.',
  PAYMENTS_NOT_CONFIGURED: 'Payments are not set up on this server yet.',
  'Invalid login credentials': 'Wrong email or password.',
  HAS_HISTORY: 'This account has bookings or gate scans, so it cannot be deleted. Disable it instead.',
  DELETE_ORGANISER: 'This is an organiser account. Delete or suspend the organiser instead.',
  HAS_BOOKINGS: 'This event has bookings, so it cannot be deleted. Cancel it instead.',
  HAS_EVENTS: 'This organiser still has events, so it cannot be deleted. Suspend it instead.',
};
export const friendly = (e: unknown) => {
  const m = (e as { message?: string })?.message ?? String(e);
  return messages[m] ?? (/fetch/i.test(m) ? 'Cannot reach the server. Check your internet and try again.' : m);
};
