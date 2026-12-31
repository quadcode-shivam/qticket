'use client';
import { Search, SlidersHorizontal } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { BouncyAccordion } from '@/vendor/beui/components/motion/bouncy-accordion';
import { supabase } from '@/lib/supabase';
import { categories } from '@/lib/discover';
import { when } from '@/lib/format';
import { Onboarding } from '@/lib/onboarding';
import { Alert, BuyerPage, EventCard, Loading, must, State, useData, type EventRow } from '@/lib/ui';

const faqs = [
  ['How long are my seats held?', 'For 5 minutes from the moment you continue to checkout. After that they are free for others.'],
  ['When do I get my ticket?', 'As soon as the payment is confirmed. It appears under My tickets.'],
  ['What if the event is cancelled?', 'Your ticket stops working and the full amount is refunded to the same payment method.'],
  ['Can I share my QR code?', 'Please do not. The first scan gets in; any later scan of the same code is rejected.'],
  ['How many seats can I book?', 'Up to 6 seats in one booking.'],
];

/** The big card at the top: swipe it, or wait and it moves on. */
function Popular({ events }: { events: EventRow[] }) {
  const [at, setAt] = useState(0);
  const [paused, setPaused] = useState(false);
  const go = (step: number) => setAt((a) => (a + step + events.length) % events.length);
  useEffect(() => {
    if (paused || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => setAt((a) => (a + 1) % events.length), 4500);
    return () => clearInterval(t);
  }, [paused, events.length]);
  const e = events[at % events.length];
  return (
    <div onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <AnimatePresence mode="wait">
        <motion.div key={e.id} className="swipe" drag="x" dragConstraints={{ left: 0, right: 0 }} onDragEnd={(_, info) => { if (Math.abs(info.offset.x) > 60) go(info.offset.x < 0 ? 1 : -1); }}
          initial={{ opacity: 0, x: 40, filter: 'blur(10px)' }} animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, x: -40, filter: 'blur(10px)' }} transition={{ duration: 0.3 }}>
          <EventCard e={e} />
        </motion.div>
      </AnimatePresence>
      <div className="dashes">{events.map((x, i) => <button key={x.id} type="button" aria-label={`Show ${x.title}`} aria-current={x.id === e.id} onClick={() => setAt(i)} />)}</div>
    </div>
  );
}

/** A show with a ring that fills up as the day gets closer. */
function Soon({ e }: { e: EventRow }) {
  const days = Math.max(0, Math.ceil((new Date(e.starts_at).getTime() - Date.now()) / 86400000));
  return (
    <Link href={`/events/${e.id}`} className="ongoing">
      <div><strong>{e.title}</strong><span className="muted">{when(e.starts_at)}</span><span className="muted">{e.venue}, {e.city}</span></div>
      <span className="ring" style={{ '--p': Math.max(5, 100 - days * 2) } as React.CSSProperties}><span>{days}<br />days</span></span>
    </Link>
  );
}

const Head = ({ title, href }: { title: string; href?: string }) => <div className="sectionhead"><h2>{title}</h2>{href && <Link href={href}>See all</Link>}</div>;

export default function Home() {
  const { data, error } = useData(() => must<EventRow[]>(supabase.from('events').select('*, tiers(*)').eq('status', 'live').gt('starts_at', new Date().toISOString()).order('starts_at').limit(100)));
  const events = data ?? [];
  // photographs look best on the big card
  const popular = [...events].sort((a, b) => Number(b.image_url.startsWith('/photos/')) - Number(a.image_url.startsWith('/photos/'))).slice(0, 5);

  return (
    <BuyerPage>
      <Onboarding />
      <div className="searchrow">
        <form className="bigsearch" action="/events" role="search"><Search size={20} aria-hidden /><input name="q" placeholder="Search" aria-label="Search events" /></form>
        <Link className="round dark" href="/events" aria-label="All filters"><SlidersHorizontal size={20} aria-hidden /></Link>
      </div>
      <Alert>{error}</Alert>
      {!data && !error && <Loading />}
      {data && !events.length && <State art="cal" title="No events on sale yet" text="Please check back soon." />}
      {events.length > 0 && (
        <>
          <nav className="chips" aria-label="Categories">
            <Link href="/events">All</Link>
            {categories(events).map(([name, , total]) => <Link key={name} href={`/events?category=${name}`}>{name} · {total}</Link>)}
          </nav>
          <Head title="Popular events" href="/events" />
          <section className="popular">
            <Popular events={popular} />
            <div className="col">{events.slice(0, 4).map((e) => <Soon key={e.id} e={e} />)}</div>
          </section>
          <Head title="On sale now" href="/events" />
          <div className="grid">{events.filter((e) => !popular.includes(e)).slice(0, 9).map((e) => <EventCard key={e.id} e={e} />)}</div>
          <Head title="Common questions" />
          <BouncyAccordion items={faqs.map(([q, a]) => ({ id: q, title: q, description: a }))} />
        </>
      )}
    </BuyerPage>
  );
}
