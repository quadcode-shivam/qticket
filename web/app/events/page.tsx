'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { money } from '@/lib/format';
import { Alert, BuyerPage, Card, EventCard, Loading, must, State, useData, type EventRow } from '@/lib/ui';

export default function Explore() {
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('All');
  const [city, setCity] = useState('All');
  const [max, setMax] = useState(10000);
  useEffect(() => { setQ(new URLSearchParams(location.search).get('q') ?? ''); }, []);
  const { data, error } = useData(() => must<EventRow[]>(supabase.from('events').select('*, tiers(*)').eq('status', 'live').gt('starts_at', new Date().toISOString()).order('starts_at')));

  const unique = (key: 'category' | 'city') => ['All', ...new Set(data?.map((e) => e[key]).filter(Boolean))];
  const shown = data?.filter((e) =>
    `${e.title} ${e.venue} ${e.city}`.toLowerCase().includes(q.toLowerCase()) &&
    (category === 'All' || e.category === category) && (city === 'All' || e.city === city) &&
    (max >= 10000 || e.tiers.some((t) => t.price_paise <= max * 100)));
  const reset = () => { setQ(''); setCategory('All'); setCity('All'); setMax(10000); };

  return (
    <BuyerPage>
      <div className="glass card col">
        <div className="row">
          <label className="field" style={{ flexBasis: 320 }}>Search<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search events, venues, cities" /></label>
          <label className="field">City<select value={city} onChange={(e) => setCity(e.target.value)}>{unique('city').map((c) => <option key={c}>{c}</option>)}</select></label>
        </div>
        <div className="row">{unique('category').map((c) => <button key={c} className={`btn ${c === category ? '' : 's'}`} style={{ borderRadius: 999 }} onClick={() => setCategory(c)}>{c}</button>)}</div>
      </div>
      <Alert>{error}</Alert>
      <div className="row top">
        <Card className="side" >
          <h2>Filters</h2>
          <label className="field">Cheapest ticket up to {max >= 10000 ? 'any price' : money(max * 100)}
            <input type="range" min={100} max={10000} step={100} value={max} onChange={(e) => setMax(Number(e.target.value))} /></label>
          <button className="btn s" onClick={reset}>Reset filters</button>
        </Card>
        <div className="grow col">
          {!data && !error && <Loading />}
          {shown?.length === 0 && <State art="search" title="No events match these filters" text="Try another city or a wider price range."><button className="btn" onClick={reset}>Reset filters</button></State>}
          <div className="grid">{shown?.map((e) => <EventCard key={e.id} e={e} />)}</div>
        </div>
      </div>
    </BuyerPage>
  );
}
