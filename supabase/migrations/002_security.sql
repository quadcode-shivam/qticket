-- Who am I? security definer so policies can read profiles without recursion.
create function my_role() returns text language sql stable security definer set search_path = public as
$$ select role from profiles where id = auth.uid() and not disabled $$;

-- The organiser I manage (null if not an organiser, disabled or suspended).
create function my_org() returns uuid language sql stable security definer set search_path = public as
$$ select p.organiser_id from profiles p join organisers o on o.id = p.organiser_id
   where p.id = auth.uid() and p.role = 'organiser' and not p.disabled and o.status = 'approved' $$;

create function owns_event(p_event uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from events where id = p_event and organiser_id = my_org()) $$;

-- security definer: visitors can read events without having access to staff_events
create function is_assigned(p_event uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from staff_events where event_id = p_event and staff_id = auth.uid()) $$;

-- Every new sign-up is a buyer. Other roles are granted only by the server (service key).
create function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- Start from zero: no direct writes from the browser, then grant back only what is needed.
revoke all on all tables in schema public from anon, authenticated;

alter table organisers enable row level security;
alter table profiles enable row level security;
alter table events enable row level security;
alter table tiers enable row level security;
alter table seats enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table tickets enable row level security;
alter table webhook_events enable row level security;
alter table refunds enable row level security;
alter table staff_events enable row level security;
alter table scan_logs enable row level security;

grant select on events, tiers to anon, authenticated;
grant select (id, event_id, tier_id, row_label, seat_no, status, held_until) on seats to anon, authenticated;
grant select on organisers, profiles, orders, order_items, refunds, staff_events, scan_logs to authenticated;
-- ticket codes are secrets: only my_tickets() returns them, and only to the buyer
grant select (id, order_id, event_id, seat_id, status, used_at, used_gate) on tickets to authenticated;
grant update (full_name) on profiles to authenticated;
grant update (title, description, category, venue, city, image_url, starts_at) on events to authenticated;

create policy read_events on events for select using (
  status in ('live','cancelled') or organiser_id = my_org() or my_role() = 'admin' or is_assigned(id));
create policy edit_events on events for update using (organiser_id = my_org() and status <> 'cancelled')
  with check (organiser_id = my_org());

-- tiers and seats follow the visibility of their event
create policy read_tiers on tiers for select using (exists (select 1 from events e where e.id = event_id));
create policy read_seats on seats for select using (exists (select 1 from events e where e.id = event_id));

create policy read_orgs on organisers for select using (
  my_role() = 'admin' or id = (select organiser_id from profiles where id = auth.uid()));
create policy read_profiles on profiles for select using (
  id = auth.uid() or my_role() = 'admin' or organiser_id = my_org());
create policy edit_own_profile on profiles for update using (id = auth.uid()) with check (id = auth.uid());

create policy read_orders on orders for select using (
  buyer_id = auth.uid() or owns_event(event_id) or my_role() = 'admin');
create policy read_items on order_items for select using (exists (select 1 from orders o where o.id = order_id));
create policy read_tickets on tickets for select using (exists (select 1 from orders o where o.id = order_id));
create policy read_refunds on refunds for select using (exists (select 1 from orders o where o.id = order_id));
create policy read_staff on staff_events for select using (staff_id = auth.uid() or owns_event(event_id));
create policy read_scans on scan_logs for select using (staff_id = auth.uid() or owns_event(event_id));

-- Buyers must see organiser-owned data of their own orders, e.g. the buyer's name for the organiser list.
create policy read_buyers_of_my_events on profiles for select using (
  exists (select 1 from orders o where o.buyer_id = profiles.id and owns_event(o.event_id)));
