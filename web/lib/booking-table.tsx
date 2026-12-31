'use client';
import Link from 'next/link';
import { money, ref } from './format';
import { seatsOf, type Booking } from './bookings';
import { State, statusChip } from './ui';

export function BookingTable({ rows }: { rows: Booking[] }) {
  if (!rows.length) return <State art="ticket" title="No bookings yet" text="Paid bookings appear here." />;
  return (
    <div className="glass table-wrap"><table>
      <thead><tr><th>Booking</th><th>Buyer</th><th>Event</th><th>Seats</th><th>Amount</th><th>Status</th></tr></thead>
      <tbody>{rows.map((b) => (
        <tr key={b.id}>
          <th><Link href={`/organiser/bookings/${b.id}`}>{ref(b.id)}</Link></th>
          <td>{b.profiles?.full_name || b.profiles?.email}</td><td>{b.events.title}</td><td>{seatsOf(b)}</td><td>{money(b.amount_paise)}</td><td>{statusChip(b.status)}</td>
        </tr>
      ))}</tbody>
    </table></div>
  );
}
