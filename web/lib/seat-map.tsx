'use client';
import { Hourglass, Star } from 'lucide-react';
import { supabase } from './supabase';
import { must } from './ui';

export type Seat = { id: string; tier_id: string; row_label: string; seat_no: number; status: 'available' | 'held' | 'sold'; held_until: string | null };

export const seatState = (s: Seat) => (s.status === 'held' && new Date(s.held_until!) <= new Date() ? 'available' : s.status);

/** Supabase returns at most 1000 rows per request, so read big venues in pages. */
export async function loadSeats(eventId: string) {
  const all: Seat[] = [];
  for (let from = 0; ; from += 1000) {
    const page = await must<Seat[]>(supabase.from('seats').select('id, tier_id, row_label, seat_no, status, held_until')
      .eq('event_id', eventId).order('id').range(from, from + 999));
    all.push(...page);
    if (page.length < 1000) return all;
  }
}

/** Seats grouped by tier and row, drawn as curved rows. Without onPick it is a read-only view. */
export function SeatMap({ tiers, seats, selected = [], onPick, stage }:
  { tiers: { id: string; name: string; price_paise: number }[]; seats: Seat[]; selected?: string[]; onPick?: (s: Seat) => void; stage?: React.ReactNode }) {
  const ordered = [...tiers].sort((a, b) => b.price_paise - a.price_paise);
  return (
    <div className="seatmap">
      {stage ?? <div className="stage-drawn"><strong>STAGE</strong></div>}
      {ordered.map((tier, index) => {
        const mine = seats.filter((s) => s.tier_id === tier.id);
        const rows = [...new Set(mine.map((s) => s.row_label))].sort();
        const front = index === 0 && ordered.length > 1;
        return (
          <div key={tier.id} className={front ? 'section front' : 'section'}>
            <p className="section-name">{front && <><Star size={12} aria-hidden /> </>}{tier.name} section · ₹{tier.price_paise / 100}</p>
            <p className="section-note">{front ? 'Front rows' : 'Main seating area'}</p>
            {rows.map((row) => {
              const list = mine.filter((s) => s.row_label === row).sort((a, b) => a.seat_no - b.seat_no);
              const middle = (list.length - 1) / 2;
              // the ends of a row sit a little higher than its middle, like a real curved hall
              const side = (i: number) => (middle ? (i - middle) / middle : 0); // -1 at the left end, 1 at the right end
              const lift = (i: number) => ({ transform: `translateY(${-18 * side(i) ** 2}px)` });
              // each chair turns a little so that it faces the middle of the stage
              const place = (i: number) => ({ ...lift(i), '--turn': `${-16 * side(i)}deg` }) as React.CSSProperties;
              return (
                <div className="seatrow" key={row}>
                  <span style={lift(0)}>Row {row}</span>
                  {list.map((s, i) => {
                    const state = seatState(s);
                    const on = selected.includes(s.id);
                    return (
                      <button key={s.id} style={place(i)} className={`seat ${on ? 'on' : state === 'available' ? '' : state}`} disabled={!onPick || state !== 'available'}
                        aria-label={`${tier.name} row ${row} seat ${s.seat_no} ${state}`} aria-pressed={on} onClick={() => onPick?.(s)}>
                        {state === 'sold' ? '' : <b>{state === 'held' && !on ? <Hourglass size={11} aria-hidden /> : s.seat_no}</b>}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

export function Legend() {
  return (
    <div className="legend">
      <span><i className="seat premium" />Premium</span><span><i className="seat" />Standard</span><span><i className="seat on" />Selected</span><span><i className="seat held" />On hold</span><span><i className="seat sold" />Sold</span>
    </div>
  );
}
