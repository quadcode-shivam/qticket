# Design note

## Shape
The browser and the gate app talk to Supabase directly for reading (Row Level Security decides what each
user may see) and call PostgreSQL functions for anything that must be all-or-nothing. Next.js Route
Handlers are used only where a secret key is needed: Razorpay, webhooks, refunds, creating accounts.

```mermaid
erDiagram
  organisers ||--o{ events : owns
  organisers ||--o{ profiles : "staff and owner"
  events ||--o{ tiers : has
  tiers ||--o{ seats : has
  events ||--o{ orders : receives
  profiles ||--o{ orders : places
  orders ||--o{ order_items : contains
  seats ||--o{ order_items : "was in"
  orders ||--o{ tickets : produces
  seats ||--o{ tickets : "one live ticket"
  orders ||--o{ refunds : "one per payment"
  events ||--o{ staff_events : "gate staff"
  events ||--o{ scan_logs : records
```
`webhook_events` stores provider event ids so a repeat is ignored.

## Seat holds
`hold_seats` runs in one transaction: it locks the chosen seat rows (`FOR UPDATE`, ordered by id so two
buyers cannot deadlock), checks that all are free, then marks them held for 5 minutes. Either all seats
are held or none. A hold is over when `held_until` has passed on the **database clock**; no background job
is needed. A unique index allows only one non-void ticket per seat, as a last line of defence.

## Payments
1. The browser holds seats. The server creates a Razorpay order using the amount stored in the database.
2. The browser shows Razorpay checkout. Its success callback is **not** trusted.
3. `payment.captured` arrives at the webhook. The HMAC signature of the raw body is checked, then
   `confirm_payment` records the event id and issues tickets in the same transaction.

| Case | What happens |
|---|---|
| Same webhook again | event id already stored: nothing |
| Webhook lost or slow | the waiting page asks the server, which asks Razorpay and runs the same function |
| Payment after the hold ended, seats still free | honoured |
| Payment after the hold ended, seats gone or event cancelled | refund queued, no ticket |
| Second payment for one order | second one refunded |
| Our error while processing | transaction rolls back, non-2xx answer, Razorpay retries |

## Cancel and refunds
`cancel_event` marks the event, voids tickets and writes one `pending` refund row per payment in one
transaction, so the list of money owed exists even if Razorpay is down. A worker claims rows with
`SKIP LOCKED`, first asks Razorpay whether the refund already exists, then sends it with an idempotency
key. Reports use gross (received) − refunded (succeeded) = net, with pending shown separately.

## QR tickets and scanning
The code is a random secret; buyers get it only through `my_tickets()`, and it is hidden once used.
`scan_ticket` locks the ticket row, so of two simultaneous scans one gets `valid` and the other
`already_used`. Staff can scan only events they are assigned to.

## Data separation
Every table has RLS. Organisers see rows only for their own events; the browser has no insert or update
rights on money, seats or tickets. Payment and refund functions can be run only with the server key.
UI route guards are for convenience only.

## Trade-offs
- **Logic in SQL:** correct under concurrency and hard to bypass, but harder to debug than TypeScript.
- **Online-only scanning:** offline entry could let one code in twice. The cost is that a gate without
  internet stops. If a request times out after the server already marked the ticket used, the retry says
  "already used" with time and gate so staff can judge.
- **Polling** (seat map every 5 s) instead of realtime: simple, but more requests.
- **No ORM or extra backend:** less code, but tied to Supabase.

## What breaks first at 10,000 users
1. Seat map polling: 10,000 open maps × (event + all seats) every 5 s is by far the largest load. Fix:
   Supabase Realtime for seat changes, a lighter status-only endpoint, caching for public event pages.
2. Database connections and CPU on a small Supabase plan. Fix: bigger compute, connection pooling.
3. Hot seats in one event queue on row locks. Fix: a waiting room for on-sale moments.
4. Cancelling a huge event: refunds are sent 100 at a time inside a web request. Fix: a queue worker
   that respects Razorpay rate limits.
5. `event_sales` counts rows on every dashboard load. Fix: summary tables.

## Admin actions and ticket links
Migration 005 adds admin functions that check the role inside the database. Events with orders cannot be deleted,
only cancelled. A shared ticket link is a random token made by the buyer; the public page shows the seat and QR,
never the buyer's name, email or price, and the buyer can switch it off.
