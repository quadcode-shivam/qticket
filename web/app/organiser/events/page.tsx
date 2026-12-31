'use client';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { money, when } from '@/lib/format';
import { loadSales } from '@/lib/sales';
import { supabase } from '@/lib/supabase';
import { Alert, Dashboard, Loading, must, State, statusChip, useData, type EventRow, type Profile } from '@/lib/ui';

function Body({ me }: { me: Profile }) {
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const { data, error } = useData(async () => ({
    // RLS also shows other organisers' live events (public), so filter to mine
    events: await must<EventRow[]>(supabase.from('events').select('*, tiers(*)').eq('organiser_id', me.organiser_id!).order('starts_at')),
    sales: await loadSales(),
  }));
  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Loading />;
  if (!data.events.length) return <State art="cal" title="No events yet" text="Create your first event, add seats and publish it."><Link className="btn" href="/organiser/events/new"><Plus size={16} aria-hidden /> Create event</Link></State>;
  const shown = data.events.filter((e) => (filter === 'all' || e.status === filter) && e.title.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <div className="row">
        <label className="field">Search<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search events" /></label>
        {['all', 'live', 'draft', 'cancelled'].map((f) => <button key={f} className={`btn ${f === filter ? '' : 's'}`} style={{ alignSelf: 'flex-end', textTransform: 'capitalize' }} onClick={() => setFilter(f)}>{f}</button>)}
      </div>
      {shown.map((e) => {
        const s = data.sales.find((x) => x.event_id === e.id);
        return (
          <Link key={e.id} href={`/organiser/events/${e.id}`} className="glass card row between" style={{ color: '#fff' }}>
            <div className="row"><img className="thumb" src={e.image_url} alt="" /><div><strong>{e.title}</strong><br /><span className="muted">{when(e.starts_at)} · {e.venue}</span></div></div>
            <div className="row">{statusChip(e.status)}<span>{s?.sold ?? 0} / {s?.capacity ?? 0} sold<br />{money(Number(s?.net_paise ?? 0))}</span></div>
          </Link>
        );
      })}
      {!shown.length && <span className="muted">No events match.</span>}
    </>
  );
}

export default function Page() {
  return <Dashboard role="organiser" title="Events" actions={<Link className="btn" href="/organiser/events/new"><Plus size={16} aria-hidden /> Create event</Link>}>{(p) => <Body me={p} />}</Dashboard>;
}
