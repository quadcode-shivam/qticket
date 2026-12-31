-- Public ticket links, and admin management of organisers and events.

alter table tickets add column share_token text unique;  -- not in the column grant: the browser cannot read it directly

-- The buyer turns a link on for one valid ticket. Asking again returns the same link.
create function share_ticket(p_ticket uuid) returns text
language plpgsql security definer set search_path = public as $$
declare v_token text;
begin
  update tickets k set share_token = coalesce(k.share_token, replace(gen_random_uuid()::text, '-', ''))
    from orders o where o.id = k.order_id and k.id = p_ticket and o.buyer_id = auth.uid() and k.status = 'valid'
    returning k.share_token into v_token;
  if v_token is null then raise exception 'NOT_ALLOWED'; end if;
  return v_token;
end $$;

-- Turning it off kills the old link; a new one is different.
create function unshare_ticket(p_ticket uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update tickets k set share_token = null from orders o
    where o.id = k.order_id and k.id = p_ticket and o.buyer_id = auth.uid();
  if not found then raise exception 'NOT_ALLOWED'; end if;
end $$;

-- What anyone holding the link sees: the ticket, never the buyer's name, email or price.
create function shared_ticket(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('title', e.title, 'venue', e.venue, 'city', e.city, 'starts_at', e.starts_at, 'tier', t.name,
           'row_label', s.row_label, 'seat_no', s.seat_no, 'status', k.status,
           'code', case when k.status = 'valid' then k.code end)
  from tickets k join events e on e.id = k.event_id join seats s on s.id = k.seat_id join tiers t on t.id = s.tier_id
  where k.share_token = p_token;
$$;

-- The admin may create an event for any approved organiser; an organiser only for itself.
create or replace function create_event(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_event uuid; v_tier uuid; v_org uuid; t jsonb;
begin
  if my_role() = 'admin' then
    select id into v_org from organisers where id = (p->>'organiser_id')::uuid and status = 'approved';
  else
    v_org := my_org();
  end if;
  if v_org is null then raise exception 'NOT_ALLOWED'; end if;
  if (p->>'starts_at')::timestamptz <= now() then raise exception 'DATE_IN_PAST'; end if;
  if jsonb_array_length(p->'tiers') not between 1 and 5 then raise exception 'TIERS_REQUIRED'; end if;
  insert into events (organiser_id, title, description, category, venue, city, image_url, starts_at)
    values (v_org, p->>'title', coalesce(p->>'description',''), coalesce(p->>'category','Music'),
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

create or replace function publish_event(p_event uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update events set status = 'live' where id = p_event and status = 'draft' and (organiser_id = my_org() or my_role() = 'admin');
  if not found then raise exception 'NOT_ALLOWED'; end if;
end $$;

-- Deleting is only for events nobody ever tried to buy. Anything with orders is cancelled instead, so sales totals stay true.
create function delete_event(p_event uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform 1 from events where id = p_event and (organiser_id = my_org() or my_role() = 'admin') for update;
  if not found then raise exception 'NOT_ALLOWED'; end if;
  if exists (select 1 from orders where event_id = p_event) then raise exception 'HAS_BOOKINGS'; end if;
  delete from events where id = p_event;
end $$;

create function admin_update_event(p_event uuid, p jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if my_role() is distinct from 'admin' then raise exception 'NOT_ALLOWED'; end if;
  update events set title = p->>'title', venue = p->>'venue', city = coalesce(p->>'city', ''),
    category = p->>'category', starts_at = (p->>'starts_at')::timestamptz
    where id = p_event and status <> 'cancelled';
  if not found then raise exception 'NOT_ALLOWED'; end if;
end $$;

create function admin_rename_organiser(p_org uuid, p_name text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if my_role() is distinct from 'admin' then raise exception 'NOT_ALLOWED'; end if;
  if length(trim(p_name)) < 2 then raise exception 'BAD_INPUT'; end if;
  update organisers set name = trim(p_name) where id = p_org;
end $$;

-- Only an organiser with no events can be deleted. Its accounts are closed, not erased.
create function admin_delete_organiser(p_org uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if my_role() is distinct from 'admin' then raise exception 'NOT_ALLOWED'; end if;
  if exists (select 1 from events where organiser_id = p_org) then raise exception 'HAS_EVENTS'; end if;
  update profiles set role = 'buyer', organiser_id = null, disabled = true where organiser_id = p_org;
  delete from organisers where id = p_org;
end $$;

-- Cancelling: the owner, or the platform admin.
create or replace function cancel_event(p_event uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare v_count int;
begin
  perform 1 from events where id = p_event and (organiser_id = my_org() or my_role() = 'admin') for update;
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

revoke execute on function share_ticket(uuid), unshare_ticket(uuid), shared_ticket(text), delete_event(uuid),
  admin_update_event(uuid, jsonb), admin_rename_organiser(uuid, text), admin_delete_organiser(uuid) from public, anon, authenticated;
grant execute on function share_ticket(uuid), unshare_ticket(uuid), delete_event(uuid),
  admin_update_event(uuid, jsonb), admin_rename_organiser(uuid, text), admin_delete_organiser(uuid) to authenticated;
grant execute on function shared_ticket(text) to anon, authenticated;
