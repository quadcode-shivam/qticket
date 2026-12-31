'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { SeatMap, type Seat } from '@/lib/seat-map';
import { Alert, Button, Card, Dashboard, Loading, must, useData, useToast, type EventRow, type Profile } from '@/lib/ui';

function Body({ id, me }: { id: string; me: Profile }) {
  const toast = useToast();
  const [prices, setPrices] = useState<Record<string, string>>({});
  const { data, error, reload } = useData(async () => ({
    event: await must<EventRow>(supabase.from('events').select('*, tiers(*)').eq('id', id).eq('organiser_id', me.organiser_id!).single()),
    seats: await must<Seat[]>(supabase.from('seats').select('id, tier_id, row_label, seat_no, status, held_until').eq('event_id', id).limit(5000)),
  }), [id]);
  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Loading />;
  return (
    <>
      <Link href={`/organiser/events/${id}`}>← {data.event.title}</Link>
      <div className="row top">
        <Card className="grow"><SeatMap tiers={data.event.tiers} seats={data.seats} /></Card>
        <Card className="side">
          <h2>Ticket prices</h2>
          {data.event.tiers.map((t) => {
            const value = prices[t.id] ?? String(t.price_paise / 100);
            return (
              <div className="row" key={t.id} style={{ alignItems: 'flex-end' }}>
                <label className="field">{t.name} (₹)<input type="number" min={1} value={value} onChange={(e) => setPrices({ ...prices, [t.id]: e.target.value })} /></label>
                <Button className="s" disabled={!(Number(value) >= 1) || data.event.status === 'cancelled'} onClick={async () => {
                  const { error } = await supabase.rpc('set_tier_price', { p_tier: t.id, p_price: Math.round(Number(value) * 100) });
                  error ? toast.fail(error) : toast.ok('Price saved'); await reload();
                }}>Save</Button>
              </div>
            );
          })}
          <span className="muted">A new price applies to new bookings only.</span>
        </Card>
      </div>
      {toast.node}
    </>
  );
}

export default function Page() {
  const { id } = useParams<{ id: string }>();
  return <Dashboard role="organiser" title="Seats and pricing">{(p) => <Body id={id} me={p} />}</Dashboard>;
}
