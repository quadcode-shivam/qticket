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
supabase/migrations/  tables, security policies, functions (run in order 001 → 005)
db-tests/             automated tests against a real PostgreSQL
docs/DESIGN.md        design note
```

## Try the live site (5 minutes)
1. Sign in at `/login` as `buyer@qticket.demo` (passwords are sent with the submission, not stored here).
2. Open **Neon Horizons Festival**, choose seats, hold them and pay. In the Razorpay test window pick
   **Netbanking**, any bank, then **Success**.
3. Open **My tickets** to see the QR code.
4. In the Android app sign in as `staff@qticket.demo` and scan it twice: **Valid**, then **Already used**.
5. Book a ticket for another event of the same organiser, sign in at `/organiser/login` as
   `organiser@qticket.demo`, cancel that event and check **Refunds** and **Reports**.
6. Sign in as `organiser2@qticket.demo`: none of the first organiser's events, sales or staff are listed.

## What you need
| Tool | Used for |
|---|---|
| Node.js 22 and npm | web app, seed script, gate app |
| Git | getting the code |
| Free Supabase account | database and login |
| Razorpay account in Test Mode | payments and refunds |
| Free Vercel account | hosting the web app (optional for local runs) |
| Android phone | gate app |
| PostgreSQL 16 on Linux or WSL | database tests only |

```bash
git clone <repository-url>
cd qticket
```

## Setup

Do the steps in this order.


### 1. Supabase
1. Create a project at supabase.com.
2. SQL editor: run the files in `supabase/migrations/` one by one, in number order.
3. Authentication → Sign In / Providers → Email: turn **Confirm email** off (demo only).
4. Project settings → API: copy the URL, the anon key and the service role key.

These files are meant for a new, empty project. Running them a second time fails with "already exists".

### 2. Razorpay (test mode)
1. In the dashboard switch to Test Mode and create API keys. Keep automatic capture on.
2. Settings → Webhooks → add `https://YOUR-SITE/api/webhooks/razorpay`, choose a secret, and tick
   `payment.captured`, `refund.processed`, `refund.failed`.
   Razorpay cannot reach `localhost`, so add this after the site is deployed. Locally, the checkout
   waiting page confirms the payment by asking Razorpay from the server.

### 3. Web app
```bash
cd web
cp .env.example .env.local    # fill in the values (Windows PowerShell: copy .env.example .env.local)
npm install
npm run seed                  # demo users and 35 demo events
npm run dev                   # http://localhost:3000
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

`CRON_SECRET` and `RAZORPAY_WEBHOOK_SECRET` are long random strings that you choose. The webhook secret
must be the same in Razorpay and in the web app. `SEED_PASSWORD` needs at least 8 characters.

`npm run seed` can be run again: existing accounts and events are kept as they are, so it does not change
passwords or move event dates.

**Deploy (Vercel)**
1. Add New → Project → import the repository.
2. Set **Root Directory** to `web`.
3. Add every variable in the table except `SEED_PASSWORD`, then deploy.
4. Put `https://YOUR-SITE/api/webhooks/razorpay` in the Razorpay webhook.
5. If you change a variable later, redeploy.

### 4. Gate app and APK
```bash
cd mobile
cp .env.example .env          # public URL and anon key only
npm install
npx expo start                # try it in Expo Go on an Android phone
```
**Build the APK with GitHub Actions** (no Android Studio needed)
1. Repository → Settings → Secrets and variables → Actions → add `EXPO_PUBLIC_SUPABASE_URL` and
   `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
2. Actions → **android-apk** → **Run workflow**.
3. Open the finished run and download **qticket-gate-apk** under Artifacts. Unzip it to get the APK.
4. Copy the APK to the phone, open it, and allow installing from this source.
5. Sign in with a gate staff account and allow the camera.

The APK is signed with the debug key, which is fine for testing but not for the Play Store.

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
hold them for 5 minutes, pay, and show a QR ticket. A ticket can be downloaded as a PDF or shared with a link that
the buyer can switch off. Anyone with the link holds the QR, and it still works only once. Favourites are kept in
the browser only.

## Dashboards
The admin can add, edit, disable and delete organisers, users and events; organisers manage their events and
gate staff. Lists support CSV import (with a downloadable template), bulk actions and CSV export. An event or
account with sales history cannot be deleted; it is cancelled or disabled, so totals stay correct.

Organisers and the admin get charts built from their own sales rows, and tables with search, filters, sorting,
pages. Reports can be filtered by event date and printed or saved as PDF. On phones the
tables turn into cards.

## Design and libraries
The look is a light mobile-app style: photo cards with a floating info strip, pill buttons and a floating bottom
menu. It was inspired by an event app concept; the code, illustrations and branding are this project's own.

| Library | Used for |
|---|---|
| [Motion](https://motion.dev) | transitions, swipe, onboarding |
| [beUI](https://github.com/starc007/ui-components) (MIT, copied into `web/vendor/beui`) | dialogs, toasts, command palette, small controls |
| [Evil Charts](https://github.com/legions-developer/evilcharts) (MIT, `web/vendor/evilcharts`) on Recharts | dashboard charts |
| TanStack Table | sorting, filtering, paging, selection |
| Papaparse, jsPDF | CSV import, ticket PDF |
| [Lucide](https://lucide.dev) | icons |

Posters, chair icons and illustrations are drawings made for this project (`web/scripts/*.py`).
Photos on five events are sample pictures.

## Tests
```bash
./db-tests/run.sh             # needs PostgreSQL 16 installed (Linux or WSL)
cd web && npm test            # webhook signature
```
The database tests cover: 100 buyers trying for one seat, the 5 minute hold, repeated and late webhooks,
two staff scanning one code at the same moment, cancel and refund totals, a second organiser trying to
read or change the first one's data, and browser users trying to fake payments or read ticket codes.
They run on plain PostgreSQL with a small stand-in for Supabase's auth schema (`db-tests/supabase_shim.sql`).
`psql` must be on the PATH; set `PG_BIN` if PostgreSQL is not in `/usr/lib/postgresql/16/bin`.
GitHub Actions runs these tests and the type checks on every push. No automated test calls Razorpay.

## If something does not work
| Problem | Check |
|---|---|
| Pay button shows a setup error instead of opening Razorpay | Razorpay variables are missing, or the key does not start with `rzp_test_` |
| Webhook shows 401 in Razorpay | `RAZORPAY_WEBHOOK_SECRET` differs between Razorpay and the web app |
| Site loads but shows no events | run `npm run seed`, and check the Supabase URL and anon key |
| Staff sees "No event is assigned" | the organiser assigns an event under **Gate staff** |
| App says "This build has no server settings" | add the two GitHub secrets and build the APK again |
| Site stopped loading data after some idle days | a free Supabase project may be paused; restore it in the dashboard |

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
