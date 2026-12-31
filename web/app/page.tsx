'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { day } from '@/lib/format';
import { Alert, BuyerPage, Card, Chip, EventCard, Loading, must, State, useData, type EventRow } from '@/lib/ui';

export default function Home() {
  const router = useRouter();
  const [q, setQ] = useState('');
  const { data, error } = useData(() => must<EventRow[]>(supabase.from('events').select('*, tiers(*)').eq('status', 'live').gt('starts_at', new Date().toISOString()).order('starts_at').limit(8)));
  const top = data?.[0];
  return (
    <BuyerPage>
      <Alert>{error}</Alert>
      {top && (
        <section className="hero" style={{ minHeight: 400 }}>
          <img src={top.image_url} alt="" />
          <div>
            <Chip kind="bad">Next up · {day(top.starts_at)}</Chip>
            <h1>{top.title}</h1>
            <span>{top.venue}, {top.city}</span>
            <div className="row"><Link className="btn" href={`/events/${top.id}`}>Select tickets</Link><Link className="btn s" href="/events">Explore all events</Link></div>
          </div>
        </section>
      )}
      <form className="glass card row" onSubmit={(e) => { e.preventDefault(); router.push('/events?q=' + encodeURIComponent(q)); }}>
        <label className="field">Search<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Events, venues, cities" /></label>
        <button className="btn" style={{ alignSelf: 'flex-end' }}>Search</button>
      </form>
      <div className="stats">
        {[['stage', 'Live shows', 'Concerts, festivals and sport'], ['ticket', 'Pick your seat', 'Held for you for 5 minutes'], ['qr', 'QR tickets', 'One code, one entry'], ['shield', 'Secure checkout', 'Razorpay test mode']].map(([a, t, d]) => (
          <Card key={t} className="center"><img className="art" src={`/art/${a}.png`} alt="" width={100} /><strong>{t}</strong><span className="muted">{d}</span></Card>
        ))}
      </div>
      <h2>Coming up</h2>
      {!data && !error && <Loading />}
      {data?.length === 0 && <State art="cal" title="No events on sale yet" text="Please check back soon." />}
      <div className="grid">{data?.map((e) => <EventCard key={e.id} e={e} />)}</div>
    </BuyerPage>
  );
}
