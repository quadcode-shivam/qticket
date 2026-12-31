-- Tables. Money is stored as integer paise, time as timestamptz (database clock).
create table organisers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  status text not null default 'approved' check (status in ('pending','approved','suspended')),
  created_at timestamptz not null default now()
);

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  role text not null default 'buyer' check (role in ('admin','organiser','staff','buyer')),
  organiser_id uuid references organisers(id),
  disabled boolean not null default false,
  created_at timestamptz not null default now()
);

create table events (
  id uuid primary key default gen_random_uuid(),
  organiser_id uuid not null references organisers(id),
  title text not null check (length(title) between 3 and 120),
  description text not null default '',
  category text not null default 'Music',
  venue text not null,
  city text not null default '',
  image_url text not null default '/photos/neon.jpg',
  starts_at timestamptz not null,
  status text not null default 'draft' check (status in ('draft','live','cancelled')),
  cancelled_at timestamptz,
  created_at timestamptz not null default now()
);
create index on events (organiser_id);

create table tiers (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  name text not null,
  price_paise integer not null check (price_paise >= 100),
  row_count integer not null check (row_count between 1 and 26),
  seats_per_row integer not null check (seats_per_row between 1 and 40)
);
create index on tiers (event_id);

create table orders (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references profiles(id),
  event_id uuid not null references events(id),
  amount_paise integer not null,
  status text not null default 'pending'
    check (status in ('pending','paid','released','refund_pending','refunded')),
  hold_expires_at timestamptz not null,
  provider_order_id text unique,
  provider_payment_id text unique,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index on orders (buyer_id);
create index on orders (event_id);

create table seats (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  tier_id uuid not null references tiers(id) on delete cascade,
  row_label text not null,
  seat_no integer not null,
  status text not null default 'available' check (status in ('available','held','sold')),
  hold_order_id uuid references orders(id),
  held_until timestamptz,
  unique (tier_id, row_label, seat_no)
);
create index on seats (event_id);

create table order_items (
  order_id uuid not null references orders(id) on delete cascade,
  seat_id uuid not null references seats(id),
  price_paise integer not null,
  primary key (order_id, seat_id)
);

create table tickets (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id),
  event_id uuid not null references events(id),
  seat_id uuid not null references seats(id),
  code text not null unique,
  status text not null default 'valid' check (status in ('valid','used','void')),
  used_at timestamptz,
  used_by uuid references profiles(id),
  used_gate text
);
-- Last line of defence against selling one seat twice.
create unique index one_live_ticket_per_seat on tickets (seat_id) where status <> 'void';
create index on tickets (order_id);

create table webhook_events (
  id text primary key,          -- provider's event id: a repeat hits this key
  type text not null,
  received_at timestamptz not null default now()
);

create table refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id),
  payment_id text not null unique,  -- one refund per payment, never two
  amount_paise integer not null,
  reason text not null,
  status text not null default 'pending' check (status in ('pending','processing','succeeded','failed')),
  provider_refund_id text,
  error text,
  attempts integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table staff_events (
  staff_id uuid not null references profiles(id) on delete cascade,
  event_id uuid not null references events(id) on delete cascade,
  gate text not null default 'Main',
  primary key (staff_id, event_id)
);

create table scan_logs (
  id bigint generated always as identity primary key,
  event_id uuid not null references events(id) on delete cascade,
  staff_id uuid not null references profiles(id),
  ticket_id uuid references tickets(id),
  result text not null check (result in ('valid','already_used','invalid')),
  scanned_at timestamptz not null default now()
);
create index on scan_logs (staff_id, scanned_at desc);
