'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { day, money, when } from '@/lib/format';
import { categories, cheapest, Rail } from '@/lib/discover';
import { Alert, BuyerPage, EventCard, Loading, must, State, useData, type EventRow } from '@/lib/ui';

const plural = (n: number) => `${n} event${n === 1 ? '' : 's'}`;

/** Time left until the next event, updated every second. */
function Countdown({ to }: { to: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const s = Math.max(0, Math.floor((new Date(to).getTime() - now) / 1000));
  const parts = [['Days', Math.floor(s / 86400)], ['Hours', Math.floor(s / 3600) % 24], ['Minutes', Math.floor(s / 60) % 60], ['Seconds', s % 60]] as const;
  return (
    <div className="glass countdown" role="timer" aria-label="Time left for the featured event">
      {parts.map(([label, value]) => <div key={label}><b>{String(value).padStart(2, '0')}</b><span>{label}</span></div>)}
    </div>
  );
}

const Heading = ({ small, big, accent }: { small: string; big: string; accent: string }) => (
  <div>
    <span className="eyebrow">{small}</span>
    <h2 className="display">{big} <em>{accent}</em></h2>
  </div>
);

/** Gates open one hour before the show. */
const agenda = (startsAt: string) => {
  const at = (minutes: number) => new Date(new Date(startsAt).getTime() + minutes * 60000)
    .toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' });
  return [
    [at(-60), 'Gates open', 'Show your QR ticket. Each code lets one person in, once.'],
    [at(-30), 'Find your seat', 'Your row and seat number are printed on the ticket.'],
    [at(0), 'Show starts', 'Sit back and enjoy.'],
  ];
};

const highlights = [
  ['stage', 'Live shows', 'Concerts, festivals and match days in your city.'],
  ['ticket', 'Pick your exact seat', 'Choose from a live seat map. No random allotment.'],
  ['hourglass', '5 minute hold', 'Your seats stay yours while you pay.'],
  ['qr', 'QR entry', 'Your ticket lives on your phone. One code, one entry.'],
  ['coins', 'Full refunds', 'If an event is cancelled, you get all your money back.'],
  ['shield', 'Verified payments', 'A ticket is issued only after the payment is confirmed. Razorpay test mode.'],
];

const steps = [
  ['booking', 'Choose your seats', 'Open an event and pick seats on the live map.'],
  ['party', 'Pay and celebrate', 'Pay in test mode and your tickets arrive instantly.'],
  ['redcarpet', 'Walk right in', 'Show the QR code at the gate and enjoy.'],
];

const faqs = [
  ['How long are my seats held?', 'For 5 minutes from the moment you continue to checkout. After that they are free for others.'],
  ['When do I get my ticket?', 'As soon as the payment is confirmed. It appears under My tickets.'],
  ['What if the event is cancelled?', 'Your ticket stops working and the full amount is refunded to the same payment method.'],
  ['Can I share my QR code?', 'Please do not. The first scan gets in; any later scan of the same code is rejected.'],
  ['How many seats can I book?', 'Up to 6 seats in one booking.'],
];

export default function Home() {
  const [tab, setTab] = useState(0);
  const { data, error } = useData(() => must<EventRow[]>(supabase.from('events').select('*, tiers(*)').eq('status', 'live').gt('starts_at', new Date().toISOString()).order('starts_at').limit(100)));
  const events = data ?? [];
  // The big banner prefers a photograph; illustrated posters are busier behind a headline.
  const next = events.find((e) => e.image_url.startsWith('/photos/')) ?? events[0];
  const byCity = [...new Map(events.map((e) => [e.city, e])).values()];
  const cities = byCity.slice(0, 12);
  const seats = events.reduce((n, e) => n + e.tiers.reduce((m, t) => m + t.row_count * t.seats_per_row, 0), 0);
  const chosen = events[tab] ?? next;
  const words = next?.title.split(' ') ?? [];
  const half = Math.ceil(words.length / 2);

  return (
    <BuyerPage>
      <Alert>{error}</Alert>
      {!data && !error && <Loading />}
      {data && !next && <State art="cal" title="No events on sale yet" text="Please check back soon." />}

      {next && (
        <>
          <section className="hero showcase">
            <img src={next.image_url} alt="" />
            <div>
              <span className="eyebrow">Featured event · {day(next.starts_at)} · {next.city}</span>
              <h1 className="giant">{words.slice(0, half).join(' ')}<em>{words.slice(half).join(' ')}</em></h1>
              <span>{when(next.starts_at)} · {next.venue}</span>
              <div className="row">
                <Link className="btn" href={`/events/${next.id}`}>Book tickets</Link>
                <Link className="btn s" href="/events">Explore all events</Link>
              </div>
            </div>
          </section>
          <Countdown to={next.starts_at} />

          <Heading small="Browse" big="Pick your" accent="kind of fun" />
          <div className="cats">
            {categories(events).map(([name, image, total]) => (
              <Link key={name} href={`/events?category=${name}`} className="cat">
                <img src={image} alt="" /><span><strong>{name}</strong><small>{total} events</small></span>
              </Link>
            ))}
          </div>

          <Rail small="Happening soon" big="Book before" accent="they go" events={events.slice(0, 12)} href="/events" />

          <section className="split">
            <img className="illus" src="/illus/listener.svg" alt="Two friends enjoying music" />
            <div className="col">
              <Heading small="About QTicket" big="Your seat," accent="your night" />
              <p className="muted lead">Book reserved seats for live events in a few taps. Pick the exact chair you want, pay securely and walk in with a QR code.</p>
              <div className="numbers">
                <div><b>{events.length}</b><span>Events on sale</span></div>
                <div><b>{byCity.length}</b><span>Cities</span></div>
                <div><b>{seats.toLocaleString('en-IN')}</b><span>Seats</span></div>
              </div>
              <Link className="btn" href="/events" style={{ alignSelf: 'flex-start' }}>Find your event</Link>
            </div>
          </section>

          <Heading small="Highlights" big="Why book" accent="with us" />
          <div className="grid">
            {highlights.map(([art, title, text]) => (
              <div key={title} className="glass card col lift">
                <img src={`/art/${art}.png`} alt="" width={72} />
                <strong>{title}</strong>
                <span className="muted">{text}</span>
              </div>
            ))}
          </div>

          <Heading small="How it works" big="Three steps to" accent="the show" />
          <div className="grid three">
            {steps.map(([art, title, text], i) => (
              <div key={title} className="glass card col center lift">
                <img className="illus" src={`/illus/${art}.svg`} alt="" />
                <strong>{i + 1}. {title}</strong>
                <span className="muted">{text}</span>
              </div>
            ))}
          </div>

          <Rail small="Live on stage" big="Music" accent="nights" events={events.filter((e) => e.category === 'Music')} href="/events?category=Music" />

          <section className="spotlight">
            {events.filter((e) => e.category === 'Music').slice(1, 4).map((e) => (
              <Link key={e.id} href={`/events/${e.id}`} className="tile">
                <img src={e.image_url} alt="" />
                <span><small>Spotlight · {day(e.starts_at)}</small><strong>{e.title}</strong><small>{e.venue}, {e.city}</small></span>
              </Link>
            ))}
          </section>

          <Rail small="Match day" big="Sports" accent="action" events={events.filter((e) => e.category === 'Sports')} href="/events?category=Sports" />
          <Rail small="Laugh out loud" big="Comedy" accent="club" events={events.filter((e) => e.category === 'Comedy')} href="/events?category=Comedy" />
          <Rail small="Curtain up" big="Theatre" accent="and arts" events={events.filter((e) => e.category === 'Theatre')} href="/events?category=Theatre" />
          <Rail small="Learn and meet" big="Talks and" accent="expos" events={events.filter((e) => e.category === 'Conference')} href="/events?category=Conference" />
          <Rail small="Easy on the pocket" big="Under" accent="₹500" events={events.filter((e) => cheapest(e) < 50000)} />

          <section className="split">
            <div className="col">
              <Heading small="Schedule" big="Event day" accent="agenda" />
              <p className="muted lead">Choose an event to see how the evening runs.</p>
              <img className="illus" src="/illus/gate.svg" alt="Ticket being scanned at the gate" />
              <Link className="btn s" href={`/events/${chosen.id}`} style={{ alignSelf: 'flex-start' }}>View {chosen.title}</Link>
            </div>
            <div className="col">
              <div className="glass tabs" role="tablist">
                {events.slice(0, 3).map((e, i) => (
                  <button key={e.id} role="tab" aria-selected={i === tab} className={i === tab ? 'on' : ''} onClick={() => setTab(i)}>
                    <strong>{day(e.starts_at)}</strong><span>{e.title}</span>
                  </button>
                ))}
              </div>
              <ol className="timeline">
                {agenda(chosen.starts_at).map(([time, title, text]) => (
                  <li key={title}><b>{time}</b><div><strong>{title}</strong><span className="muted">{text}</span></div></li>
                ))}
              </ol>
            </div>
          </section>

          <Heading small="Explore" big="Events by" accent="city" />
          <div className="tiles">
            {cities.map((e) => (
              <Link key={e.city} href={`/events?q=${encodeURIComponent(e.city)}`} className="tile">
                <img src={e.image_url} alt="" />
                <span><strong>{e.city}</strong><small>{plural(events.filter((x) => x.city === e.city).length)} · from {money(Math.min(...events.filter((x) => x.city === e.city).map(cheapest)))}</small></span>
              </Link>
            ))}
          </div>

          <section className="split">
            <div className="col">
              <Heading small="For organisers" big="Sell your" accent="next show" />
              <p className="muted lead">Create events, set up seat tiers, add gate staff and follow sales and refunds in one place. Each organiser sees only their own data.</p>
              <Link className="btn" href="/organiser/login" style={{ alignSelf: 'flex-start' }}>Organiser sign in</Link>
            </div>
            <img className="illus" src="/illus/concert.svg" alt="" />
          </section>

          <section className="split">
            <div className="col">
              <Heading small="Help" big="Common" accent="questions" />
              <img className="illus" src="/illus/search.svg" alt="" />
            </div>
            <div className="col">
              {faqs.map(([q, a]) => (
                <details key={q} className="glass faq"><summary>{q}</summary><p className="muted">{a}</p></details>
              ))}
            </div>
          </section>

          <section className="cta glass">
            <img className="illus" src="/illus/cheer.svg" alt="" />
            <h2 className="display">Ready for <em>showtime?</em></h2>
            <span className="muted">Seats sell fast. Pick yours now.</span>
            <Link className="btn" href={`/events/${next.id}/seats`}>Choose seats for {next.title}</Link>
          </section>
        </>
      )}

      <footer className="footer">
        <span><strong>QTicket</strong> · Demo project. Events are sample data and payments run in test mode.</span>
        <span className="row">
          <Link href="/events">Events</Link><Link href="/tickets">My tickets</Link>
          <Link href="/organiser/login">Organiser sign in</Link><Link href="/admin/login">Admin</Link>
        </span>
      </footer>
    </BuyerPage>
  );
}
