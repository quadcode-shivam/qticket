'use client';
import { Armchair, Calendar, Check, Flame, Hourglass, MapPin, Maximize, Minus, Plus, RotateCcw, Ticket, X } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Stage, Steps } from '@/lib/event-ui';
import { friendly, money, when } from '@/lib/format';
import { Legend, loadSeats, SeatMap, seatState, type Seat } from '@/lib/seat-map';
import { BuyerPage, Button, Card, Chip, Loading, Modal, must, State, useData, useProfile, type EventRow } from '@/lib/ui';

export default function ChooseSeats() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const profile = useProfile();
  const [selected, setSelected] = useState<string[]>([]);
  const [problem, setProblem] = useState('');
  const [zoom, setZoom] = useState(1);
  const map = useRef<HTMLDivElement>(null);
  const [canFull, setCanFull] = useState(false); // iPhones cannot show part of a page full screen
  useEffect(() => { setCanFull(!!document.fullscreenEnabled); }, []);
  // a message outside the full-screen map would be invisible, so leave full screen to show it
  useEffect(() => { if (problem && document.fullscreenElement) void document.exitFullscreen(); }, [problem]);
  const { data, error, reload } = useData(async () => ({
    event: await must<EventRow>(supabase.from('events').select('*, tiers(*)').eq('id', id).single()),
    seats: await loadSeats(id),
    pending: await must<{ id: string }[]>(supabase.from('orders').select('id').eq('event_id', id).eq('status', 'pending').gt('hold_expires_at', new Date().toISOString())).catch(() => []),
  }), [id]);

  // on a narrow screen start with the middle of the hall in view, not its left edge
  const loaded = !!data;
  useEffect(() => { const box = map.current?.querySelector('.hall-scroll'); if (box) box.scrollLeft = (box.scrollWidth - box.clientWidth) / 2; }, [loaded]);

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
  const dearest = [...event.tiers].sort((a, b) => b.price_paise - a.price_paise)[0];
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
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/events">Events</Link> / <Link href={`/events?category=${event.category}`}>{event.category}</Link> / <Link href={`/events?q=${encodeURIComponent(event.city)}`}>{event.city}</Link> / <Link href={`/events/${id}`}>{event.title}</Link>
      </nav>
      <div className="row between">
        <div className="col" style={{ gap: 6 }}>
          <div className="row"><h1>{event.title}</h1><Chip kind="bad">Live {event.category.toLowerCase()}</Chip><Chip kind="warn"><Flame size={14} aria-hidden /> {seats.filter((s) => s.tier_id === dearest.id && seatState(s) === 'available').length} {dearest.name} seats remaining</Chip></div>
          <span className="facts muted"><span><Calendar size={16} aria-hidden /> {when(event.starts_at)}</span><span><MapPin size={16} aria-hidden /> {event.venue}, {event.city}</span><span><Ticket size={16} aria-hidden /> Tickets from {money(Math.min(...event.tiers.map((t) => t.price_paise)))}</span></span>
        </div>
        <Steps at={1} />
      </div>
      {profile?.role === 'buyer' && pending.length > 0 && <div className="glass card row between"><span>You have seats on hold for this event.</span><Link className="btn" href={`/checkout/${pending[0].id}`}>Continue to payment</Link></div>}
      <div className="row top">
        <div ref={map} className="glass card col grow hall">
          <div className="hall-decor" aria-hidden="true">
            <b className="lamp l1" /><b className="lamp l2" /><b className="lamp r2" /><b className="lamp r1" />
            <span className="floor" />
          </div>
          <div className="hall-scroll"><div style={{ zoom }}><SeatMap tiers={event.tiers} seats={seats} selected={selected} onPick={pick} stage={<Stage category={event.category} />} /></div></div>
          <div className="row between">
            <div className="row" style={{ gap: 8 }}>
              <button className="tool" onClick={() => setZoom((z) => Math.min(1.6, z + 0.15))} aria-label="Zoom in"><Plus size={16} aria-hidden /></button>
              <button className="tool" onClick={() => setZoom((z) => Math.max(0.55, z - 0.15))} aria-label="Zoom out"><Minus size={16} aria-hidden /></button>
              <button className="tool" onClick={() => { setZoom(1); setSelected([]); }}><RotateCcw size={16} aria-hidden /> Reset</button>
              {canFull && <button className="tool" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void map.current?.requestFullscreen?.(); }}><Maximize size={16} aria-hidden /> Full map</button>}
            </div>
            <Legend />
          </div>
        </div>
        <Card className="side">
          <div className="row" style={{ flexWrap: 'nowrap' }}><img className="thumb" src={event.image_url} alt="" /><div className="col" style={{ gap: 2 }}><strong>{event.venue}</strong><span className="muted">{event.city}</span></div></div>
          <hr />
          <strong>Selected seats ({picked.length} of 6)</strong>
          <div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={6} aria-valuenow={picked.length}><i style={{ width: `${(picked.length / 6) * 100}%` }} /></div>
          {picked.length === 0 && <div className="nothing"><Armchair size={38} aria-hidden /><strong>No seats selected yet</strong><span className="muted">Tap any available seat on the map. You can select up to 6 seats.</span></div>}
          {picked.map((s) => <div className="kv" key={s.id}><span>{tierOf(s).name} · {s.row_label}{s.seat_no}</span><span>{money(tierOf(s).price_paise)} <button className="x" onClick={() => pick(s)} aria-label={`Remove seat ${s.row_label}${s.seat_no}`}><X size={14} aria-hidden /></button></span></div>)}
          <div className="kv total"><span>Total</span><span>{money(total)}</span></div>
          <span className="muted">No extra fees.</span>
          <div className="holdnote"><Hourglass size={14} aria-hidden /> Your 5 minute hold starts when you continue</div>
          <div className="row">
            <Button className="grow-btn" disabled={!picked.length || profile === undefined} onClick={hold}>{picked.length ? 'Hold seats and checkout' : 'Select seats to proceed'}</Button>
            <Link className="btn s" href={`/events/${id}`}>Back</Link>
          </div>
          <span className="muted center"><Check size={13} aria-hidden /> Full refund if the event is cancelled · <Check size={13} aria-hidden /> Razorpay test mode</span>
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
