-- Booking, payment, refunds and gate scanning.
-- Lock order everywhere is: event -> order -> seats (by id). This prevents deadlocks.

-- Hold seats for 5 minutes. All seats or none.
create function hold_seats(p_event uuid, p_seats uuid[]) returns orders
language plpgsql security definer set search_path = public as $$
declare
  v_order orders;
  v_count int;
  v_free int;
  v_total int;
begin
  if my_role() is distinct from 'buyer' then raise exception 'BUYERS_ONLY'; end if;
  v_count := coalesce(array_length(p_seats, 1), 0);
  if v_count < 1 or v_count > 6 then raise exception 'SEAT_LIMIT'; end if;

  perform 1 from events e join organisers o on o.id = e.organiser_id
    where e.id = p_event and e.status = 'live' and e.starts_at > now() and o.status = 'approved'
    for share of e;
  if not found then raise exception 'EVENT_NOT_ON_SALE'; end if;

  -- my earlier unpaid hold on this event is given up
  for v_order in select * from orders
    where buyer_id = auth.uid() and event_id = p_event and status = 'pending' for update
  loop
    update orders set status = 'released' where id = v_order.id;
    update seats set status = 'available', hold_order_id = null, held_until = null
      where hold_order_id = v_order.id and status = 'held';
  end loop;

  -- row locks: a second buyer waits here, then sees the seat as held
  perform 1 from seats where id = any(p_seats) and event_id = p_event order by id for update;

  select count(*), coalesce(sum(t.price_paise), 0) into v_free, v_total
    from seats s join tiers t on t.id = s.tier_id
    where s.id = any(p_seats) and s.event_id = p_event
      and (s.status = 'available' or (s.status = 'held' and s.held_until <= now()));
  if v_free <> v_count then raise exception 'SEAT_TAKEN'; end if;

  insert into orders (buyer_id, event_id, amount_paise, hold_expires_at)
    values (auth.uid(), p_event, v_total, now() + interval '5 minutes') returning * into v_order;
  insert into order_items (order_id, seat_id, price_paise)
    select v_order.id, s.id, t.price_paise from seats s join tiers t on t.id = s.tier_id where s.id = any(p_seats);
  update seats set status = 'held', hold_order_id = v_order.id, held_until = v_order.hold_expires_at
    where id = any(p_seats);
  return v_order;
end $$;

create function release_order(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update orders set status = 'released' where id = p_order and buyer_id = auth.uid() and status = 'pending';
  if found then
    update seats set status = 'available', hold_order_id = null, held_until = null
      where hold_order_id = p_order and status = 'held';
  end if;
end $$;

-- Server only. Called by the verified payment webhook. Safe to call any number of times.
create function confirm_payment(p_event_id text, p_provider_order text, p_payment text, p_amount int)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_order orders;
  v_live boolean;
  v_need int;
  v_free int;
begin
  insert into webhook_events (id, type) values (p_event_id, 'payment.captured') on conflict do nothing;
  if not found then return 'duplicate_event'; end if;

  select * into v_order from orders where provider_order_id = p_provider_order;
  if not found then raise exception 'UNKNOWN_ORDER'; end if;   -- rollback, provider retries
  select status = 'live' into v_live from events where id = v_order.event_id for share;
  select * into v_order from orders where id = v_order.id for update;

  if v_order.provider_payment_id = p_payment then return 'already_processed'; end if;

  -- a second, different payment for an order that is already settled: give that money back
  if v_order.provider_payment_id is not null then
    insert into refunds (order_id, payment_id, amount_paise, reason)
      values (v_order.id, p_payment, p_amount, 'duplicate_payment') on conflict (payment_id) do nothing;
    return 'refund_required';
  end if;

  select count(*) into v_need from order_items where order_id = v_order.id;
  perform 1 from seats where id in (select seat_id from order_items where order_id = v_order.id)
    order by id for update;
  -- a late payment is honoured if nobody else owns the seats now
  select count(*) into v_free from seats
    where id in (select seat_id from order_items where order_id = v_order.id)
      and (status = 'available' or hold_order_id = v_order.id or (status = 'held' and held_until <= now()));

  if v_live and v_free = v_need and p_amount = v_order.amount_paise then
    update orders set status = 'paid', provider_payment_id = p_payment, paid_at = now() where id = v_order.id;
    update seats set status = 'sold', hold_order_id = v_order.id, held_until = null
      where id in (select seat_id from order_items where order_id = v_order.id);
    insert into tickets (order_id, event_id, seat_id, code)
      select v_order.id, v_order.event_id, seat_id,
             replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
      from order_items where order_id = v_order.id;
    return 'confirmed';
  end if;

  -- money arrived but we cannot give the seats: record it and refund, never lose it
  update orders set status = 'refund_pending', provider_payment_id = p_payment, paid_at = now() where id = v_order.id;
  update seats set status = 'available', hold_order_id = null, held_until = null
    where hold_order_id = v_order.id and status = 'held';
  insert into refunds (order_id, payment_id, amount_paise, reason)
    values (v_order.id, p_payment, p_amount,
            case when not v_live then 'event_cancelled'
                 when p_amount <> v_order.amount_paise then 'amount_mismatch'
                 else 'seats_gone' end);
  return 'refund_required';
end $$;

-- Organiser cancels: tickets stop working and every paid order gets one refund row.
create function cancel_event(p_event uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare v_count int;
begin
  perform 1 from events where id = p_event and organiser_id = my_org() for update;
  if not found then raise exception 'NOT_ALLOWED'; end if;
  update events set status = 'cancelled', cancelled_at = coalesce(cancelled_at, now()) where id = p_event;
  update tickets set status = 'void' where event_id = p_event and status <> 'void';
  insert into refunds (order_id, payment_id, amount_paise, reason)
    select id, provider_payment_id, amount_paise, 'event_cancelled' from orders
    where event_id = p_event and status = 'paid'
    on conflict (payment_id) do nothing;
  get diagnostics v_count = row_count;
  update orders set status = 'refund_pending' where event_id = p_event and status = 'paid';
  update orders set status = 'released' where event_id = p_event and status = 'pending';
  update seats set status = 'available', hold_order_id = null, held_until = null
    where event_id = p_event and status = 'held';
  return v_count;
end $$;

-- Server only. Hands refunds to one worker at a time (skip locked).
create function claim_refunds(p_limit int default 20) returns setof refunds
language sql security definer set search_path = public as $$
  update refunds set status = 'processing', attempts = attempts + 1, updated_at = now()
  where id in (
    select id from refunds
    where status = 'pending'
       or (status = 'failed' and attempts < 5)
       or (status = 'processing' and updated_at < now() - interval '2 minutes')
    order by created_at limit p_limit for update skip locked)
  returning *;
$$;

-- Server only. A succeeded refund is final.
create function record_refund(p_payment text, p_status text, p_provider_refund text default null, p_error text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v refunds;
begin
  update refunds set status = p_status, provider_refund_id = coalesce(p_provider_refund, provider_refund_id),
         error = p_error, updated_at = now()
    where payment_id = p_payment and status <> 'succeeded' returning * into v;
  if found and v.status = 'succeeded' and v.reason <> 'duplicate_payment' then
    update orders set status = 'refunded' where id = v.order_id;
  end if;
end $$;

-- Gate scan. The single UPDATE ... where status = 'valid' lets exactly one of two staff win.
create function scan_ticket(p_event uuid, p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_gate text;
  v_ticket tickets;
  v_result text := 'invalid';
  v_info jsonb := '{}';
begin
  select gate into v_gate from staff_events where event_id = p_event and staff_id = auth.uid();
  if not found or my_role() is distinct from 'staff' then raise exception 'NOT_ASSIGNED'; end if;

  update tickets set status = 'used', used_at = now(), used_by = auth.uid(), used_gate = v_gate
    where code = p_code and event_id = p_event and status = 'valid' returning * into v_ticket;
  if found then
    v_result := 'valid';
  else
    select * into v_ticket from tickets where code = p_code and event_id = p_event;
    if found and v_ticket.status = 'used' then v_result := 'already_used'; end if;
  end if;

  if v_ticket.id is not null then
    select jsonb_build_object('seat', t.name || ' · ' || s.row_label || '-' || s.seat_no,
             'holder', p.full_name, 'used_at', v_ticket.used_at, 'used_gate', v_ticket.used_gate)
      into v_info from seats s join tiers t on t.id = s.tier_id
      join orders o on o.id = v_ticket.order_id join profiles p on p.id = o.buyer_id
      where s.id = v_ticket.seat_id;
  end if;
  insert into scan_logs (event_id, staff_id, ticket_id, result) values (p_event, auth.uid(), v_ticket.id, v_result);
  return v_info || jsonb_build_object('result', v_result);
end $$;
