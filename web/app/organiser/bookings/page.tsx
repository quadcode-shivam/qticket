'use client';
import { loadBookings } from '@/lib/bookings';
import { BookingTable } from '@/lib/booking-table';
import { Alert, Dashboard, Loading, useData } from '@/lib/ui';

function Body() {
  const { data, error } = useData(() => loadBookings(1000));
  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Loading />;
  return <BookingTable rows={data} />;
}

export default function Page() {
  return <Dashboard role="organiser" title="Bookings">{() => <Body />}</Dashboard>;
}
