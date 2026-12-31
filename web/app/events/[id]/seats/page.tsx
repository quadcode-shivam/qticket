'use client';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { friendly, money } from '@/lib/format';
import { SeatMap, seatState, type Seat } from '@/lib/seat-map';
import { BuyerPage, Button, Card, Loading, Modal, must, State, useData, useProfile, type EventRow } from '@/lib/ui';

export default function ChooseSeats() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const profile = useProfile();
  const [selected, setSelected] = useState<string[]>([]);
  const [problem, setProblem] = useState('');
  const { data, error, reload } = useData(async () => ({
    event: await must<EventRow>(supabase.from('events').select('*, tiers(*)').eq('id', id).single()),
    seats: await must<Seat[]>(supabase.from('seats').select('id, tier_id, row_label, seat_no, status, held_until').eq('event_id', id).limit(5000)),
    pending: await must<{ id: string }[]>(supabase.from('orders').select('id').eq('event_id', id).eq('status', 'pending').gt('hold_expires_at', new Date().toISOString())).catch(() => []),
  }), [id]);

  // keep the map fresh while the buyer is choosing
  useEffect(() => { const t = setInterval(reload, 5000); return () => clearInterval(t); }, [reload]);
  // drop picks that someone else took meanwhile
  useEffect(() => {
    if (!data) return;
    setSelected((ids) => {
      const free = ids.filter((i) => data.seats.some((s) => s.id === i && seatState(s) === 'available'));
      if (free.length !== ids.length) setProblem(friendly({ message: 'SEAT_TAKEN' }));
      return free;
    });
  }, [data]);

  if (error) return <BuyerPage><State art="wifi" title="Could not load seats" text={error}><button className="btn" onClick={reload}>Try again</button></State></BuyerPage>;
  if (!data) return <BuyerPage><Loading /></BuyerPage>;
  const { event, seats, pending } = data;
  if (event.status !== 'live') return <BuyerPage><State art="cardx" title="Not on sale" text="This event is not selling tickets."><Link className="btn" href="/events">Explore events</Link></State></BuyerPage>;

  const picked = seats.filter((s) => selected.includes(s.id));
  const tierOf = (s: Seat) => event.tiers.find((t) => t.id === s.tier_id)!;
  const total = picked.reduce((sum, s) => sum + tierOf(s).price_paise, 0);
  const pick = (s: Seat) => setSelected((ids) => ids.includes(s.id) ? ids.filter((i) => i !== s.id) : ids.length < 6 ? [...ids, s.id] : (setProblem(friendly({ message: 'SEAT_LIMIT' })), ids));

  async function hold() {
    if (!profile) return router.push(`/login?next=/events/${id}/seats`);
    const { data: order, error } = await supabase.rpc('hold_seats', { p_event: id, p_seats: selected });
    if (error) { setProblem(friendly(error)); setSelected([]); return reload(); }
    router.push(`/checkout/${order.id}`);
  }

  return (
    <BuyerPage>
      <h1>{event.title}: select seats</h1>
      {pending.length > 0 && <div className="glass card row between"><span>You have seats on hold for this event.</span><Link className="btn" href={`/checkout/${pending[0].id}`}>Continue to payment</Link></div>}
      <div className="row top">
        <Card className="grow"><SeatMap tiers={event.tiers} seats={seats} selected={selected} onPick={pick} /></Card>
        <Card className="side">
          <div className="row"><img className="thumb" src={event.image_url} alt="" /><strong>{event.venue}</strong></div>
          <strong>Selected seats ({picked.length} of 6)</strong>
          {picked.length === 0 && <span className="muted">No seats selected</span>}
          {picked.map((s) => <div className="kv" key={s.id}><span>{tierOf(s).name} · {s.row_label}{s.seat_no}</span><span>{money(tierOf(s).price_paise)}</span></div>)}
          <div className="kv total"><span>Total</span><span>{money(total)}</span></div>
          <Button className="full" disabled={!picked.length || profile === undefined} onClick={hold}>{picked.length ? 'Hold seats and checkout' : 'Select a seat'}</Button>
          <span className="muted">Your 5 minute hold starts when you continue.</span>
        </Card>
      </div>
      {problem && (
        <Modal title="Seats changed" onClose={() => setProblem('')}>
          <img className="art pop" src="/art/hourglass.png" alt="" width={120} />
          <span>{problem}</span>
          <button className="btn" onClick={() => setProblem('')}>Choose again</button>
        </Modal>
      )}
    </BuyerPage>
  );
}
