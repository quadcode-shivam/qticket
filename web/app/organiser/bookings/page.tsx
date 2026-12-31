'use client';
import { useState } from 'react';
import { ref } from '@/lib/format';
import { loadBookings } from '@/lib/bookings';
import { BookingTable } from '@/lib/booking-table';
import { Alert, Dashboard, Loading, useData } from '@/lib/ui';

function Body() {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const { data, error } = useData(() => loadBookings());
  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Loading />;
  const rows = data.filter((b) => (status === 'all' || b.status === status) &&
    `${ref(b.id)} ${b.profiles?.full_name} ${b.profiles?.email} ${b.events.title}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <div className="row">
        <label className="field">Search<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Booking, buyer or event" /></label>
        <label className="field">Status<select value={status} onChange={(e) => setStatus(e.target.value)}><option value="all">All</option><option value="paid">Paid</option><option value="refund_pending">Refund pending</option><option value="refunded">Refunded</option></select></label>
      </div>
      <BookingTable rows={rows} />
    </>
  );
}

export default function Page() {
  return <Dashboard role="organiser" title="Bookings">{() => <Body />}</Dashboard>;
}
