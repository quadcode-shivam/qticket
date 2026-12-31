'use client';
import { Armchair, Calendar, Check, Clock, DoorOpen, Flame, Info, MapPin, Star, Ticket, Users, Zap } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Banner, EventActions } from '@/lib/event-ui';
import { loadSeats, seatState } from '@/lib/seat-map';
import { supabase } from '@/lib/supabase';
import { money } from '@/lib/format';
import { BuyerPage, Card, Chip, Loading, must, State, useData, type EventRow } from '@/lib/ui';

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

  return (
    <BuyerPage>
      <section className="hero event-hero">
        <Banner e={e} />
        <div>
          <div className="row">
            {e.status === 'cancelled' ? <Chip kind="bad">Cancelled</Chip> : free === 0 ? <Chip kind="bad">Sold out</Chip> : (
              <>{free < seats.length * 0.3 && <Chip kind="warn"><Flame size={14} aria-hidden /> Selling fast</Chip>}<Chip kind="warn"><Ticket size={14} aria-hidden /> {free} of {seats.length} seats available</Chip></>
            )}
          </div>
          <h1>{e.title}</h1>
          <span className="facts">
            <span><Calendar size={16} aria-hidden /> {at(e.starts_at, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })}</span>
            <span><Clock size={16} aria-hidden /> {at(e.starts_at, { hour: 'numeric', minute: '2-digit' })}</span>
            <span><MapPin size={16} aria-hidden /> {e.venue}, {e.city}</span>
          </span>
          <div className="row between">
            <div className="row" style={{ gap: 8 }}><Chip>{e.category}</Chip><Chip>Reserved seating</Chip><Chip>QR entry</Chip></div>
            <EventActions key={e.id} e={e} />
          </div>
        </div>
      </section>
      <div className="row top">
        <div className="grow col">
          <Card>
            <h2><Info size={20} aria-hidden /> About the event</h2>
            <span className="muted" style={{ whiteSpace: 'pre-wrap' }}>{e.description || 'Details coming soon.'}</span>
            <div className="row" style={{ gap: 8 }}><Chip>{e.category}</Chip><Chip>{e.city}</Chip><Chip>Live event</Chip></div>
            <span className="facts muted"><span><DoorOpen size={16} aria-hidden /> Gates open {at(gates, { hour: 'numeric', minute: '2-digit' })}</span><span><Users size={16} aria-hidden /> Up to 6 seats per booking</span></span>
            <h2>Good to know</h2>
            <ul className="know">
              <li>Your ticket is a QR code on your phone. Each code lets one person in, once.</li>
              <li>Your seats are held for 5 minutes while you pay.</li>
              <li>If the organiser cancels the event, you get a full refund.</li>
            </ul>
          </Card>
          <Card>
            <h2><MapPin size={20} aria-hidden /> Venue</h2>
            <div className="row between top">
              <div className="col" style={{ gap: 4 }}><strong>{e.venue}</strong><span className="muted">{e.city}</span></div>
              <a className="mapbox" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${e.venue}, ${e.city}`)}`} target="_blank" rel="noreferrer">
                <span className="dot"><MapPin size={30} aria-hidden /></span><span className="btn s">View on Google Maps</span>
              </a>
            </div>
          </Card>
        </div>
        <Card className="side tickets">
          <div className="row between"><h2><Ticket size={20} aria-hidden /> Tickets</h2>{!past && free > 0 && e.status === 'live' && <Chip kind="warn">Pick seats to proceed</Chip>}</div>
          {tiers.map((t, i) => (
            <div key={t.id} className="tier">
              <span className="muted">{t.name} tier</span>
              <div className="kv"><strong>{i === 0 ? <Star size={16} aria-hidden /> : <Ticket size={16} aria-hidden />} {t.name}</strong><strong>{money(t.price_paise)}</strong></div>
              <span className="muted">{i === 0 && tiers.length > 1 ? 'Closest to the stage' : 'Standard seating'}</span>
              <Chip>{rows(t.id)} · Reserved</Chip>
            </div>
          ))}
          {e.status === 'cancelled' ? <div className="alert">This event was cancelled. Everyone who paid is being refunded in full.</div>
            : past ? <button className="btn" disabled>This event has started</button>
              : free === 0 ? <button className="btn" disabled>Sold out</button>
                : <Link className="btn full" href={`/events/${e.id}/seats`}><Armchair size={18} aria-hidden /> Choose seats</Link>}
          <span className="muted center"><Zap size={13} aria-hidden /> Seats are held for 5 minutes. Cancelled events are refunded in full.</span>
          <div className="assure"><span><Check size={13} aria-hidden /> Confirmed after payment</span><span><Check size={13} aria-hidden /> Razorpay test mode</span><span><Check size={13} aria-hidden /> Digital QR ticket</span></div>
        </Card>
      </div>
    </BuyerPage>
  );
}
