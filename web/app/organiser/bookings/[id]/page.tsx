'use client';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { money, ref, when } from '@/lib/format';
import { loadBooking, seatsOf } from '@/lib/bookings';
import { Card, Dashboard, Loading, must, State, statusChip, useData } from '@/lib/ui';

function Body({ id }: { id: string }) {
  const { data, error } = useData(async () => ({
    booking: await loadBooking(id),
    tickets: await must<{ id: string; status: string; used_at: string | null; used_gate: string | null; seats: { row_label: string; seat_no: number } }[]>(
      supabase.from('tickets').select('id, status, used_at, used_gate, seats(row_label, seat_no)').eq('order_id', id)),
  }), [id]);
  if (error) return <State art="shield" title="Booking not found" text="It does not exist or belongs to another organiser."><Link className="btn" href="/organiser/bookings">All bookings</Link></State>;
  if (!data) return <Loading />;
  const b = data.booking;
  const rows: [string, React.ReactNode][] = [['Event', b.events.title], ['Buyer', `${b.profiles?.full_name} (${b.profiles?.email})`], ['Seats', seatsOf(b)], ['Amount', money(b.amount_paise)],
    ['Status', statusChip(b.status)], ['Paid at', b.paid_at ? when(b.paid_at) : '—'], ['Razorpay payment', b.provider_payment_id ?? '—']];
  return (
    <>
      <Link href="/organiser/bookings"><ArrowLeft size={14} aria-hidden /> All bookings</Link>
      <Card><h2>{ref(b.id)}</h2>{rows.map(([k, v]) => <div className="kv" key={k}><span>{k}</span><span>{v}</span></div>)}</Card>
      <Card><h2>Tickets</h2>
        {data.tickets.map((t) => <div className="kv" key={t.id}><span>Seat {t.seats.row_label}{t.seats.seat_no}</span><span>{t.used_at ? `Used ${when(t.used_at)} at ${t.used_gate} ` : ''}{statusChip(t.status)}</span></div>)}
      </Card>
    </>
  );
}

export default function Page() {
  const { id } = useParams<{ id: string }>();
  return <Dashboard role="organiser" title="Booking details">{() => <Body id={id} />}</Dashboard>;
}
