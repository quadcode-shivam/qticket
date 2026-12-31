# QTicket: event ticket booking

Reserved-seat ticketing for organisers, buyers, gate staff and a platform admin.

**Live site:** https://qticket-omega.vercel.app (payments are in Razorpay test mode; no real money moves)

| Part | Built with |
|---|---|
| Web (buyer, organiser, admin) and server APIs | Next.js (App Router, Route Handlers), TypeScript |
| Database, login, data security | Supabase (PostgreSQL, Auth, Row Level Security) |
| Seat locking, payment confirm, QR scan | PostgreSQL functions (RPC) |
| Payments and refunds | Razorpay **test mode** |
| Gate staff app | Expo (React Native), Android |

```
web/                  Next.js app (screens in app/, server APIs in app/api/)
mobile/               Expo gate app
supabase/migrations/  tables, security policies, functions (run in order 001 → 004)
db-tests/             automated tests against a real PostgreSQL
docs/DESIGN.md        design note
```

## Setup

### 1. Supabase
1. Create a project at supabase.com.
2. SQL editor: run the four files in `supabase/migrations/` one by one, in number order.
3. Authentication → Sign In / Providers → Email: turn **Confirm email** off (demo only).
4. Project settings → API: copy the URL, the anon key and the service role key.

### 2. Razorpay (test mode)
1. In the dashboard switch to Test Mode and create API keys. Keep automatic capture on.
2. Settings → Webhooks → add `https://YOUR-SITE/api/webhooks/razorpay`, choose a secret, and tick
   `payment.captured`, `refund.processed`, `refund.failed`.

### 3. Web app
```bash
cd web
cp .env.example .env.local    # fill in the values
npm install
npm run seed                  # demo users and 35 demo events
npm run dev
```

| Variable | Where it is used | Secret? |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | browser and server | no |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | browser and server (RLS applies) | no |
| `SUPABASE_SERVICE_ROLE_KEY` | server only | **yes** |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | server only (only `rzp_test_` keys are accepted) | **yes** |
| `RAZORPAY_WEBHOOK_SECRET` | server only | **yes** |
| `CRON_SECRET` | daily refund retry job | **yes** |
| `SEED_PASSWORD` | seed script | **yes** |

**Deploy (Vercel):** import the repository, set Root Directory to `web`, add the variables above, deploy,
then put the live URL in the Razorpay webhook.

### 4. Gate app and APK
```bash
cd mobile
cp .env.example .env          # public URL and anon key only
npm install
npx expo start                # try it in Expo Go on an Android phone
```
APK: add `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` as GitHub repository secrets,
run the **android-apk** workflow from the Actions tab and download the artifact. It is signed with the
debug key, which is fine for testing but not for the Play Store.

## Demo logins
Password is whatever you set in `SEED_PASSWORD`.

| Role | Email | Sign in at |
|---|---|---|
| Platform admin | admin@qticket.demo | `/admin/login` |
| Organiser 1 (Apex Events) | organiser@qticket.demo | `/organiser/login` |
| Organiser 2 (Echo Live) | organiser2@qticket.demo | `/organiser/login` |
| Gate staff | staff@qticket.demo, staff2@qticket.demo | Android app |
| Buyer | buyer@qticket.demo | `/login` |

## What a buyer can do
Browse and filter events (category, city, price, date, weekday, saved), pick seats on a curved theatre map,
hold them for 5 minutes, pay, and show a QR ticket. Favourites are kept in the browser only.

## Artwork
Event posters, chair icons and illustrations are original drawings made for this project
(`web/scripts/*.py`). Interface icons come from [Lucide](https://lucide.dev) (ISC licence).
Photos on five events are sample pictures. `web/public/test/` holds temporary test artwork;
the pages fall back to the poster and a drawn stage if it is deleted.

## Tests
```bash
./db-tests/run.sh             # needs PostgreSQL 16 installed (Linux or WSL)
cd web && npm test            # webhook signature
```
The database tests cover: 100 buyers trying for one seat, the 5 minute hold, repeated and late webhooks,
two staff scanning one code at the same moment, cancel and refund totals, a second organiser trying to
read or change the first one's data, and browser users trying to fake payments or read ticket codes.
They run on plain PostgreSQL with a small stand-in for Supabase's auth schema (`db-tests/supabase_shim.sql`).

## Assumptions
- Prices are in Indian rupees; no extra fees or taxes.
- 1 to 6 seats per booking. A tier is a block of up to 26 rows × 40 seats.
- Only buyers can sign up. The admin creates organisers; organisers create their gate staff. Both get a
  temporary password and can change it at `/set-password` (no invite email).
- A cancelled event refunds the full amount. Buyers cannot cancel single tickets.
- Scanning needs internet. Without it the app says "not verified" and never "valid".

## Not finished / limits
- No file upload for event images; the organiser picks one of six bundled pictures.
- No "forgot password" email, no booking confirmation email.
- The seat map draws each tier as curved rows facing a stage; it is not a drawing of the real venue.
- Event descriptions are short sample text. Venues and events are made up.
- Refunds that fail are retried by the organiser's button or a once-a-day job, not every few minutes.
- No rate limiting beyond what Supabase Auth provides.
