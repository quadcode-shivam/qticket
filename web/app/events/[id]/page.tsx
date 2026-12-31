'use client';
import { Calendar, ChevronLeft, DoorOpen, MapPin, Plus, Users } from 'lucide-react';
import { motion } from 'motion/react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Banner, EventActions } from '@/lib/event-ui';
import { loadSeats, seatState } from '@/lib/seat-map';
import { supabase } from '@/lib/supabase';
import { money } from '@/lib/format';
import { BuyerPage, Chip, Loading, must, State, useData, type EventRow } from '@/lib/ui';

const at = (iso: string, options: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', ...options });

export default function EventDetails() {
  const { id } = useParams<{ id: string }>();
  const { data, error } = useData(async () => {
    const event = await must<EventRow>(supabase.from('events').select('*, tiers(*)').eq('id', id).single());
    return { event, seats: await loadSeats(id) };
  }, [id]);

  if (error) return <BuyerPage><State art="search" title="Event not found" text="It may have been removed."><Link className="btn" href="/events">Explore events</Link></State></BuyerPage>;
  if (!data) return <BuyerPage><Loading /></BuyerPage>;
  const { event: e, seats } = data;
  const free = seats.filter((s) => seatState(s) === 'available').length;
  const past = new Date(e.starts_at) <= new Date();
  const gates = new Date(new Date(e.starts_at).getTime() - 3600000).toISOString();
  const tiers = [...e.tiers].sort((a, b) => b.price_paise - a.price_paise);
  const rows = (tierId: string) => {
    const labels = [...new Set(seats.filter((s) => s.tier_id === tierId).map((s) => s.row_label))].sort();
    return labels.length > 1 ? `Rows ${labels[0]}–${labels.at(-1)}` : `Row ${labels[0]}`;
  };

  const open = e.status === 'live' && !past && free > 0;
  const stateText = e.status === 'cancelled' ? 'Cancelled' : past ? 'This event has started' : free === 0 ? 'Sold out' : '';
  const appear = (i: number) => ({ initial: { opacity: 0, y: 22, filter: 'blur(10px)' }, animate: { opacity: 1, y: 0, filter: 'blur(0px)' }, transition: { delay: i * 0.08, duration: 0.4 } });

  return (
    <BuyerPage title="Event details" back={<Link href="/events" className="round" aria-label="Back to all events"><ChevronLeft size={22} aria-hidden /></Link>}>
      <div className="detail">
        <motion.div className="col" {...appear(0)}>
          <Banner e={e} className="cover" />
          <EventActions key={e.id} e={e} />
        </motion.div>
        <div className="col">
          <motion.div className="col" {...appear(1)} style={{ gap: 10 }}>
            <div className="row" style={{ gap: 8 }}><Chip>{e.category}</Chip>{free > 0 && free < seats.length * 0.3 && <Chip kind="warn">Selling fast</Chip>}{stateText && <Chip kind="bad">{stateText}</Chip>}</div>
            <h2 style={{ fontSize: 28 }}>{e.title}</h2>
            <span className="muted" style={{ whiteSpace: 'pre-wrap' }}>{e.description || 'Details coming soon.'}</span>
            <div className="inforow"><span><Calendar size={17} aria-hidden /> {at(e.starts_at, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })}</span><span><Users size={17} aria-hidden /> {free} of {seats.length} seats left</span></div>
            <div className="inforow"><span><DoorOpen size={17} aria-hidden /> Gates open {at(gates, { hour: 'numeric', minute: '2-digit' })}</span></div>
          </motion.div>
          <motion.div className="softrow" {...appear(2)}>
            <div><strong>{e.venue}</strong><small>{e.city}</small></div>
            <a className="btn" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${e.venue}, ${e.city}`)}`} target="_blank" rel="noreferrer"><MapPin size={16} aria-hidden /> Directions</a>
          </motion.div>
          {tiers.map((t, i) => (
            <motion.div key={t.id} className="softrow tier" {...appear(3 + i)}>
              <div><small>{t.name} ticket · {rows(t.id)}</small><b>{money(t.price_paise)}</b></div>
              {open && <Link className="round" href={`/events/${e.id}/seats`} aria-label={`Choose ${t.name} seats`}><Plus size={20} aria-hidden /></Link>}
            </motion.div>
          ))}
          <span className="muted">Up to 6 seats per booking. Seats are held for 5 minutes while you pay, and cancelled events are refunded in full.</span>
        </div>
      </div>
      {e.status === 'cancelled' && <div className="alert">This event was cancelled. Everyone who paid is being refunded in full.</div>}
      <div className="buybar">
        <div><b>{money(Math.min(...tiers.map((t) => t.price_paise)))}</b><span className="muted">Starting price</span></div>
        {open ? <Link className="btn accent" href={`/events/${e.id}/seats`}>Choose seats</Link> : <button type="button" className="btn" disabled>{stateText}</button>}
      </div>
    </BuyerPage>
  );
}
