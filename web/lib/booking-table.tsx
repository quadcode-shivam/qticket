'use client';
import Link from 'next/link';
import { isoDay, money, ref } from './format';
import { seatsOf, type Booking } from './bookings';
import { DataTable } from './table';
import { State, statusChip } from './ui';

export function BookingTable({ rows }: { rows: Booking[] }) {
  if (!rows.length) return <State art="ticket" title="No bookings yet" text="Paid bookings appear here." />;
  return (
    <DataTable rows={rows} rowKey={(b) => b.id} filename="bookings" placeholder="Search booking, buyer or event"
      filters={[{ label: 'Status', options: ['paid', 'refund_pending', 'refunded'], match: (b, v) => b.status === v }]}
      columns={[
        { label: 'Booking', value: (b) => ref(b.id), render: (b) => <Link href={`/organiser/bookings/${b.id}`}>{ref(b.id)}</Link> },
        { label: 'Buyer', value: (b) => b.profiles?.full_name || b.profiles?.email },
        { label: 'Email', value: (b) => b.profiles?.email ?? '', csvOnly: true },
        { label: 'Event', value: (b) => b.events.title },
        { label: 'Seats', value: (b) => seatsOf(b) },
        { label: 'Amount (INR)', value: (b) => b.amount_paise / 100, render: (b) => money(b.amount_paise) },
        { label: 'Paid on', value: (b) => isoDay(b.paid_at ?? b.created_at) },
        { label: 'Status', value: (b) => b.status, render: (b) => statusChip(b.status) },
      ]} />
  );
}
