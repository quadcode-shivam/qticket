'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { money, when } from '@/lib/format';
import { BuyerPage, Card, Chip, Loading, must, State, useData, type EventRow } from '@/lib/ui';

export default function EventDetails() {
  const { id } = useParams<{ id: string }>();
  const { data, error } = useData(async () => {
    const event = await must<EventRow>(supabase.from('events').select('*, tiers(*)').eq('id', id).single());
    const seats = await must<{ status: string; held_until: string | null }[]>(supabase.from('seats').select('status, held_until').eq('event_id', id).limit(5000));
    const free = seats.filter((s) => s.status === 'available' || (s.status === 'held' && new Date(s.held_until!) <= new Date())).length;
    return { event, free, total: seats.length };
  }, [id]);

  if (error) return <BuyerPage><State art="search" title="Event not found" text="It may have been removed."><Link className="btn" href="/events">Explore events</Link></State></BuyerPage>;
  if (!data) return <BuyerPage><Loading /></BuyerPage>;
  const { event: e, free, total } = data;
  const past = new Date(e.starts_at) <= new Date();
  return (
    <BuyerPage>
      <section className="hero">
        <img src={e.image_url} alt="" />
        <div>
          {e.status === 'cancelled' ? <Chip kind="bad">Cancelled</Chip> : free === 0 ? <Chip kind="bad">Sold out</Chip> : <Chip kind="warn">{free} of {total} seats left</Chip>}
          <h1>{e.title}</h1>
          <span>{when(e.starts_at)} · {e.venue}, {e.city}</span>
        </div>
      </section>
      <div className="row top">
        <div className="grow col">
          <Card><h2>About</h2><span className="muted" style={{ whiteSpace: 'pre-wrap' }}>{e.description || 'Details coming soon.'}</span><Chip>{e.category}</Chip></Card>
          <Card><h2>Venue</h2><div className="row"><img src="/art/pin.png" alt="" width={56} /><span>{e.venue}, {e.city}</span></div></Card>
        </div>
        <Card className="side">
          <h2>Tickets</h2>
          {[...e.tiers].sort((a, b) => b.price_paise - a.price_paise).map((t) => <div key={t.id} className="kv"><span>{t.name}</span><strong>{money(t.price_paise)}</strong></div>)}
          {e.status === 'cancelled' ? <div className="alert">This event was cancelled. Everyone who paid is being refunded in full.</div>
            : past ? <button className="btn" disabled>This event has started</button>
              : free === 0 ? <button className="btn" disabled>Sold out</button>
                : <Link className="btn full" href={`/events/${e.id}/seats`}>Choose seats</Link>}
          <span className="muted">Seats are held for 5 minutes. Cancelled events are refunded in full.</span>
        </Card>
      </div>
    </BuyerPage>
  );
}
