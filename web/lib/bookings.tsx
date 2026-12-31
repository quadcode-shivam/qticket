'use client';
import { supabase } from './supabase';
import { must } from './ui';

export type Booking = {
  id: string; status: string; amount_paise: number; created_at: string; paid_at: string | null; provider_payment_id: string | null;
  events: { id: string; title: string }; profiles: { full_name: string; email: string };
  order_items: { seats: { row_label: string; seat_no: number } }[];
};
const fields = 'id, status, amount_paise, created_at, paid_at, provider_payment_id, events(id, title), profiles(full_name, email), order_items(seats(row_label, seat_no))';

export const loadBookings = (limit = 200) => must<Booking[]>(supabase.from('orders').select(fields)
  .in('status', ['paid', 'refund_pending', 'refunded']).order('created_at', { ascending: false }).limit(limit));
export const loadBooking = (id: string) => must<Booking>(supabase.from('orders').select(fields).eq('id', id).single());
export const seatsOf = (b: Booking) => b.order_items.map((i) => `${i.seats.row_label}${i.seats.seat_no}`).join(', ');
