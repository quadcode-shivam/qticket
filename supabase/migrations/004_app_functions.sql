-- Functions used by the web and mobile screens.

-- Create an event with its tiers and seats in one transaction.
create function create_event(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_event uuid; v_tier uuid; t jsonb;
begin
  if my_org() is null then raise exception 'NOT_ALLOWED'; end if;
  if (p->>'starts_at')::timestamptz <= now() then raise exception 'DATE_IN_PAST'; end if;
  if jsonb_array_length(p->'tiers') not between 1 and 5 then raise exception 'TIERS_REQUIRED'; end if;
  insert into events (organiser_id, title, description, category, venue, city, image_url, starts_at)
    values (my_org(), p->>'title', coalesce(p->>'description',''), coalesce(p->>'category','Music'),
            p->>'venue', coalesce(p->>'city',''), coalesce(p->>'image_url','/photos/neon.jpg'), (p->>'starts_at')::timestamptz)
    returning id into v_event;
  for t in select * from jsonb_array_elements(p->'tiers') loop
    insert into tiers (event_id, name, price_paise, row_count, seats_per_row)
      values (v_event, t->>'name', (t->>'price_paise')::int, (t->>'row_count')::int, (t->>'seats_per_row')::int)
      returning id into v_tier;
    insert into seats (event_id, tier_id, row_label, seat_no)
      select v_event, v_tier, chr(64 + r), c
      from generate_series(1, (t->>'row_count')::int) r, generate_series(1, (t->>'seats_per_row')::int) c;
  end loop;
  return v_event;
end $$;

create function publish_event(p_event uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update events set status = 'live' where id = p_event and organiser_id = my_org() and status = 'draft';
  if not found then raise exception 'NOT_ALLOWED'; end if;
end $$;

-- Price change applies to future holds only; sold and held orders keep their price.
create function set_tier_price(p_tier uuid, p_price int) returns void
language plpgsql security definer set search_path = public as $$
begin
  update tiers set price_paise = p_price where id = p_tier and owns_event(event_id);
  if not found then raise exception 'NOT_ALLOWED'; end if;
end $$;

-- The buyer's tickets, including the secret QR code.
create function my_tickets() returns table (
  ticket_id uuid, order_id uuid, event_id uuid, title text, venue text, starts_at timestamptz,
  image_url text, tier text, row_label text, seat_no int, code text, status text)
language sql stable security definer set search_path = public as $$
  select k.id, k.order_id, e.id, e.title, e.venue, e.starts_at, e.image_url, t.name, s.row_label, s.seat_no,
         case when k.status = 'valid' then k.code end, k.status
  from tickets k join orders o on o.id = k.order_id join events e on e.id = k.event_id
  join seats s on s.id = k.seat_id join tiers t on t.id = s.tier_id
  where o.buyer_id = auth.uid() order by e.starts_at, s.row_label, s.seat_no;
$$;

-- Sales per event: organiser sees own events, admin sees all.
-- gross = money received, refunded = money returned, net = gross - refunded.
create function event_sales() returns table (
  event_id uuid, organiser_id uuid, title text, status text, starts_at timestamptz,
  capacity bigint, sold bigint, checked_in bigint,
  gross_paise bigint, refunded_paise bigint, pending_refund_paise bigint, net_paise bigint)
language sql stable security definer set search_path = public as $$
  select e.id, e.organiser_id, e.title, e.status, e.starts_at,
    (select count(*) from seats s where s.event_id = e.id),
    (select count(*) from tickets k where k.event_id = e.id and k.status <> 'void'),
    (select count(*) from tickets k where k.event_id = e.id and k.status = 'used'),
    m.gross, r.done, r.open, m.gross - r.done
  from events e
  cross join lateral (select coalesce(sum(amount_paise), 0)::bigint gross from orders o
     where o.event_id = e.id and o.status in ('paid','refund_pending','refunded')) m
  cross join lateral (select
       coalesce(sum(f.amount_paise) filter (where f.status = 'succeeded'), 0)::bigint done,
       coalesce(sum(f.amount_paise) filter (where f.status <> 'succeeded'), 0)::bigint open
     from refunds f join orders o on o.id = f.order_id
     where o.event_id = e.id and f.reason <> 'duplicate_payment') r
  where e.organiser_id = my_org() or my_role() = 'admin'
  order by e.starts_at;
$$;

create function admin_set_organiser(p_org uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if my_role() is distinct from 'admin' then raise exception 'NOT_ALLOWED'; end if;
  update organisers set status = p_status where id = p_org;
end $$;

-- Gate dashboard numbers, only for staff assigned to the event (staff cannot read orders or tickets directly).
create function gate_stats(p_event uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if my_role() is distinct from 'staff' or not is_assigned(p_event) then raise exception 'NOT_ASSIGNED'; end if;
  return (select jsonb_build_object(
    'sold', count(*) filter (where status <> 'void'),
    'checked_in', count(*) filter (where status = 'used')) from tickets where event_id = p_event);
end $$;

-- Who may run what. Payment and refund functions are for the server key only.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function my_role(), my_org(), owns_event(uuid), is_assigned(uuid) to anon, authenticated;
grant execute on function hold_seats(uuid, uuid[]), release_order(uuid), cancel_event(uuid), scan_ticket(uuid, text),
  create_event(jsonb), publish_event(uuid), set_tier_price(uuid, int), my_tickets(), event_sales(),
  admin_set_organiser(uuid, text), gate_stats(uuid) to authenticated;
grant execute on function confirm_payment(text, text, text, int), claim_refunds(int),
  record_refund(text, text, text, text) to service_role;
