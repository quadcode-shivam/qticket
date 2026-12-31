'use client';
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { day, money } from '@/lib/format';
import { Alert, BuyerPage, EventCard, Loading, must, State, useData, type EventRow } from '@/lib/ui';
import { categories, cheapest, Rail, Slider } from '@/lib/discover';
import { Segmented, Switch } from '@/lib/motion';

const DAY = 86400000;
const dates = [['Any date', Infinity], ['Next 2 weeks', 14], ['Next 30 days', 30], ['Next 60 days', 60]] as const;
const weekdays = [['Any day', [0, 1, 2, 3, 4, 5, 6]], ['Weekend', [0, 6]], ['Weekday', [1, 2, 3, 4, 5]]] as const;
const sorts = { soon: 'Soonest first', low: 'Price: low to high', high: 'Price: high to low', name: 'Name: A to Z' };
type Picked = { categories: string[]; cities: string[] };
const none: Picked = { categories: [], cities: [] };

export default function Explore() {
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<Picked>(none);
  const [within, setWithin] = useState(0);
  const [weekday, setWeekday] = useState(0);
  const [sort, setSort] = useState<keyof typeof sorts>('soon');
  const [max, setMax] = useState<number | null>(null); // null means any price
  const [savedOnly, setSavedOnly] = useState(false);
  const [saved, setSaved] = useState<string[]>([]); // favourites kept in this browser
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const url = new URLSearchParams(location.search);
    setQ(url.get('q') ?? '');
    try { setSaved(Object.keys(localStorage).filter((k) => k.startsWith('fav:') && localStorage.getItem(k) === '1').map((k) => k.slice(4))); } catch { /* private browsing */ }
    const category = url.get('category');
    if (category) setPicked((p) => ({ ...p, categories: [category] }));
  }, []);
  const { data, error } = useData(() => must<EventRow[]>(supabase.from('events').select('*, tiers(*)').eq('status', 'live').gt('starts_at', new Date().toISOString()).order('starts_at')));
  const all = data ?? [];

  const matches: Record<keyof Picked, (e: EventRow, value: string) => boolean> = {
    categories: (e, v) => e.category === v,
    cities: (e, v) => e.city === v,
  };
  // Slider limit: the dearest starting price, rounded up to the next ₹100.
  const top = Math.max(100, ...all.map((e) => Math.ceil(cheapest(e) / 10000) * 100));
  const shown = all.filter((e) =>
    (!savedOnly || saved.includes(e.id)) &&
    (max === null || cheapest(e) <= max * 100) &&
    `${e.title} ${e.venue} ${e.city}`.toLowerCase().includes(q.trim().toLowerCase()) &&
    (Object.keys(matches) as (keyof Picked)[]).every((key) => !picked[key].length || picked[key].some((v) => matches[key](e, v))) &&
    new Date(e.starts_at).getTime() - Date.now() <= dates[within][1] * DAY &&
    (weekdays[weekday][1] as readonly number[]).includes(new Date(e.starts_at).getDay()),
  ).sort((a, b) => sort === 'low' ? cheapest(a) - cheapest(b) : sort === 'high' ? cheapest(b) - cheapest(a)
    : sort === 'name' ? a.title.localeCompare(b.title) : a.starts_at.localeCompare(b.starts_at));

  const toggle = (key: keyof Picked, value: string) => setPicked((p) => ({ ...p, [key]: p[key].includes(value) ? p[key].filter((v) => v !== value) : [...p[key], value] }));
  const reset = () => { setQ(''); setPicked(none); setWithin(0); setWeekday(0); setMax(null); setSavedOnly(false); setSort('soon'); };
  const filtering = !!(q || within || weekday || savedOnly || max !== null || picked.categories.length || picked.cities.length);
  const cities = [...new Set(all.map((e) => e.city).filter(Boolean))].sort();
  const count = (key: keyof Picked, value: string) => all.filter((e) => matches[key](e, value)).length;

  const group = (title: string, key: keyof Picked, values: string[]) => (
    <fieldset className="checks">
      <legend>{title}</legend>
      {values.map((v) => (
        <label key={v}><input type="checkbox" checked={picked[key].includes(v)} onChange={() => toggle(key, v)} /><span>{v}</span><small>{count(key, v)}</small></label>
      ))}
    </fieldset>
  );
  const radios = (title: string, list: readonly (readonly [string, unknown])[], value: number, set: (n: number) => void) => (
    <fieldset className="checks">
      <legend>{title}</legend>
      {list.map(([label], i) => <label key={label}><input type="radio" name={title} checked={value === i} onChange={() => set(i)} /><span>{label}</span></label>)}
    </fieldset>
  );

  return (
    <BuyerPage>
      <section className="banner">
        <div>
          <span className="eyebrow">Explore</span>
          <h1 className="display">Find your next <em>night out</em></h1>
          <p className="muted lead">{all.length} events in {cities.length} cities. Filter by type, city, price and date.</p>
          <input className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search events, venues, cities" aria-label="Search events" />
        </div>
        <img src="/illus/concert.svg" alt="" />
      </section>

      <div className="cats">
        {categories(all).map(([name, image, total]) => (
          <button key={name} className={`cat ${picked.categories.includes(name) ? 'on' : ''}`} aria-pressed={picked.categories.includes(name)} onClick={() => toggle('categories', name)}>
            <img src={image} alt="" /><span><strong>{name}</strong><small>{total} events</small></span>
          </button>
        ))}
      </div>

      <Alert>{error}</Alert>
      {!filtering && <Rail small="Happening soon" big="This" accent="month" events={all.filter((e) => new Date(e.starts_at).getTime() - Date.now() <= 30 * DAY)} />}

      <div className="row between">
        <h2 className="display">{filtering ? 'Your' : 'All'} <em>{filtering ? 'results' : 'events'}</em></h2>
        <div className="row">
          <button className="btn s only-small" onClick={() => setOpen(!open)} aria-expanded={open}>{open ? 'Hide filters' : 'Filters'}</button>
          <label className="field" style={{ flex: 'none' }}>Sort by<select value={sort} onChange={(e) => setSort(e.target.value as keyof typeof sorts)}>{Object.entries(sorts).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        </div>
      </div>
      {filtering && (
        <div className="row">
          <span className="muted">{shown.length} found</span>
          {(Object.keys(picked) as (keyof Picked)[]).flatMap((key) => picked[key].map((v) => <button key={key + v} className="pill" onClick={() => toggle(key, v)} aria-label={`Remove ${v}`}>{v} <X size={13} aria-hidden /></button>))}
          {savedOnly && <button className="pill" onClick={() => setSavedOnly(false)}>Saved <X size={13} aria-hidden /></button>}
          {max !== null && <button className="pill" onClick={() => setMax(null)}>Up to {money(max * 100)} <X size={13} aria-hidden /></button>}
          {!!within && <button className="pill" onClick={() => setWithin(0)}>{dates[within][0]} <X size={13} aria-hidden /></button>}
          {!!weekday && <button className="pill" onClick={() => setWeekday(0)}>{weekdays[weekday][0]} <X size={13} aria-hidden /></button>}
          <button className="pill clear" onClick={reset}>Clear all</button>
        </div>
      )}
      <div className="explore">
        <aside className={`glass card col filters ${open ? 'open' : ''}`}>
          <fieldset className="checks">
            <legend>My list</legend>
            <Switch on={savedOnly} onChange={setSavedOnly}>{`Saved events (${all.filter((e) => saved.includes(e.id)).length})`}</Switch>
          </fieldset>
          {group('Category', 'categories', categories(all).map((c) => c[0]))}
          <Slider label="Maximum price" min={100} max={top} step={50} value={max ?? top} onChange={(v) => setMax(v >= top ? null : v)} format={(v) => money(v * 100)} />
          {radios('Date', dates, within, setWithin)}
          <fieldset className="checks"><legend>Day</legend><Segmented label="Day" value={String(weekday)} options={[['0', 'Any'], ['1', 'Weekend'], ['2', 'Weekday']]} onChange={(v) => setWeekday(Number(v))} /></fieldset>
          {group('City', 'cities', cities)}
          <button className="btn s" onClick={reset}>Reset filters</button>
        </aside>
        <div className="col">
          {!data && !error && <Loading />}
          {data && shown.length === 0 && <State art="search" title="No events match these filters" text={all.length ? `Try fewer filters. The next event is on ${day(all[0].starts_at)}.` : 'No events are on sale yet.'}><button className="btn" onClick={reset}>Reset filters</button></State>}
          <div className="grid">{shown.map((e) => <EventCard key={e.id} e={e} />)}</div>
        </div>
      </div>
    </BuyerPage>
  );
}
