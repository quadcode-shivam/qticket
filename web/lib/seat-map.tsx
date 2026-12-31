'use client';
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

/** Seats grouped by tier and row. Without onPick it is a read-only view. */
export function SeatMap({ tiers, seats, selected = [], onPick }:
  { tiers: { id: string; name: string; price_paise: number }[]; seats: Seat[]; selected?: string[]; onPick?: (s: Seat) => void }) {
  return (
    <div className="col" style={{ overflowX: 'auto' }}>
      <div className="glass center" style={{ padding: 8, borderRadius: '10px 10px 60px 60px' }}><span className="muted">STAGE</span></div>
      {[...tiers].sort((a, b) => b.price_paise - a.price_paise).map((tier) => {
        const mine = seats.filter((s) => s.tier_id === tier.id);
        const rows = [...new Set(mine.map((s) => s.row_label))].sort();
        return (
          <div key={tier.id}>
            <p className="center" style={{ margin: '8px 0', fontWeight: 700 }}>{tier.name} · ₹{tier.price_paise / 100}</p>
            {rows.map((row) => (
              <div className="seatrow" key={row}>
                <span>Row {row}</span>
                {mine.filter((s) => s.row_label === row).sort((a, b) => a.seat_no - b.seat_no).map((s) => {
                  const state = seatState(s);
                  const on = selected.includes(s.id);
                  return (
                    <button key={s.id} className={`seat ${on ? 'on' : state === 'available' ? '' : state}`} disabled={!onPick || state !== 'available'}
                      aria-label={`${tier.name} row ${row} seat ${s.seat_no} ${state}`} aria-pressed={on} onClick={() => onPick?.(s)}>
                      {state === 'sold' ? '×' : s.seat_no}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        );
      })}
      <div className="row" style={{ justifyContent: 'center' }}>
        <span className="chip">Free</span><span className="chip bad">Selected</span><span className="chip warn">On hold</span><span className="chip">× Sold</span>
      </div>
    </div>
  );
}
