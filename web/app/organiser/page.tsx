'use client';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { money } from '@/lib/format';
import { loadBookings } from '@/lib/bookings';
import { BookingTable } from '@/lib/booking-table';
import { loadSales, NetChart, totals } from '@/lib/sales';
import { Alert, Card, Dashboard, Loading, Stat, useData } from '@/lib/ui';

function Body() {
  const { data, error } = useData(async () => ({ sales: await loadSales(), bookings: await loadBookings(5) }));
  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Loading />;
  const t = totals(data.sales);
  return (
    <>
      <div className="stats">
        <Stat label="Gross sales" value={money(t.gross)} note={`${data.sales.length} events`} />
        <Stat label="Tickets sold" value={t.sold} note={`${t.in} checked in`} />
        <Stat label="Net after refunds" value={money(t.net)} note={`${money(t.refunded)} refunded`} />
        <Stat label="Refunds pending" value={money(t.pending)} />
      </div>
      <Card><h2>Net sales by event</h2>{data.sales.length ? <NetChart rows={data.sales} /> : <span className="muted">Create your first event to see sales.</span>}</Card>
      <h2>Recent bookings</h2>
      <BookingTable rows={data.bookings} />
    </>
  );
}

export default function Page() {
  return <Dashboard role="organiser" title="Dashboard" actions={<Link className="btn" href="/organiser/events/new"><Plus size={16} aria-hidden /> Create event</Link>}>{() => <Body />}</Dashboard>;
}
