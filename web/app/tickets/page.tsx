'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Segmented } from '@/lib/motion';
import { supabase } from '@/lib/supabase';
import { money, ref, when } from '@/lib/format';
import { Alert, BuyerPage, Card, Guard, Loading, must, State, statusChip, useData } from '@/lib/ui';

type Booking = { id: string; status: string; amount_paise: number; created_at: string; events: { title: string; starts_at: string; image_url: string; status: string }; order_items: { seat_id: string }[]; refunds: { status: string; amount_paise: number }[] };
const label: Record<string, string> = { paid: 'Confirmed', refund_pending: 'Refund in progress', refunded: 'Refunded' };

const inTab = (b: Booking, tab: string) => {
  const cancelled = b.events.status === 'cancelled' || b.status !== 'paid';
  const past = new Date(b.events.starts_at).getTime() < Date.now();
  return tab === 'all' || (tab === 'cancelled' ? cancelled : !cancelled && (tab === 'past' ? past : !past));
};

function List() {
  const [tab, setTab] = useState<'all' | 'upcoming' | 'past' | 'cancelled'>('all');
  const { data, error } = useData(() => must<Booking[]>(supabase.from('orders')
    .select('id, status, amount_paise, created_at, events(title, starts_at, image_url, status), order_items(seat_id), refunds(status, amount_paise)')
    .in('status', ['paid', 'refund_pending', 'refunded']).order('created_at', { ascending: false })));
  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Loading />;
  if (!data.length) return <State art="ticket" title="No tickets yet" text="Your bookings will show here."><Link className="btn" href="/events">Explore events</Link></State>;
  return (
    <div className="col">
      <Segmented label="Show bookings" value={tab} onChange={setTab} options={[['all', 'All'], ['upcoming', 'Upcoming'], ['past', 'Past'], ['cancelled', 'Cancelled']]} />
      {!data.filter((b) => inTab(b, tab)).length && <State art="ticket" title="Nothing here" text="No bookings in this list." />}
      {data.filter((b) => inTab(b, tab)).map((b) => (
        <Card key={b.id} className="up">
          <div className="row between">
            <div className="row"><img className="thumb" src={b.events.image_url} alt="" /><div><strong>{b.events.title}</strong><br /><span className="muted">{when(b.events.starts_at)} · {ref(b.id)} · {b.order_items.length} seat(s) · {money(b.amount_paise)}</span></div></div>
            <div className="row">
              {b.events.status === 'cancelled' && statusChip('cancelled')}
              <span className={`chip ${b.status === 'paid' ? 'ok' : 'warn'}`}>{label[b.status]}</span>
              {b.status === 'paid' && <Link className="btn" href={`/tickets/${b.id}`}>QR tickets</Link>}
            </div>
          </div>
          {b.refunds.map((r, i) => <div key={i} className="kv"><span>Refund of {money(r.amount_paise)}</span><span>{r.status === 'succeeded' ? 'Sent to your payment method' : r.status === 'failed' ? 'Delayed, will be retried' : 'Processing'}</span></div>)}
        </Card>
      ))}
    </div>
  );
}

export default function Page() {
  return <BuyerPage><Guard role="buyer" login="/login">{() => <List />}</Guard></BuyerPage>;
}
