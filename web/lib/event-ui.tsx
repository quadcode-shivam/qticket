'use client';
import { ArrowDown, CalendarPlus, Heart, Share2 } from 'lucide-react';
import { useState } from 'react';
import type { EventRow } from './ui';

/**
 * Temporary test artwork in public/test/. To remove it, delete that folder and empty these two maps;
 * a missing file also falls back by itself to the event poster or the drawn stage.
 */
export const banners: Record<string, string> = { '/posters/openmic.svg': '/test/comedy-banner.jpg' };
const stages: Record<string, string> = { Comedy: '/test/comedy-stage.jpg' };

export function Banner({ e }: { e: EventRow }) {
  return <img src={banners[e.image_url] ?? e.image_url} alt="" onError={(x) => { x.currentTarget.onerror = null; x.currentTarget.src = e.image_url; }} />;
}

/** The stage, curved like the seat rows, with spotlights sweeping from behind it towards the seats. */
export function Stage({ category }: { category: string }) {
  const [broken, setBroken] = useState(false);
  const art = stages[category];
  return (
    <div className="stage">
      <div className="beams" aria-hidden="true">{[0, 1, 2, 3, 4, 5, 6].map((n) => <i key={n} />)}</div>
      <div className="stage-face">
        {art && !broken ? <img src={art} alt="Stage. All seats face the stage." onError={() => setBroken(true)} />
          : <div className="stage-drawn"><strong>STAGE · PERFORMANCE AREA</strong><span>All seats face the stage <ArrowDown size={13} aria-hidden /></span></div>}
      </div>
    </div>
  );
}

export function Steps({ at }: { at: 1 | 2 | 3 }) {
  return (
    <ol className="steps" aria-label="Booking progress">
      {['Select seats', 'Review', 'Checkout'].map((name, i) => <li key={name} className={i + 1 === at ? 'on' : i + 1 < at ? 'done' : ''} aria-current={i + 1 === at ? 'step' : undefined}><b>{String(i + 1).padStart(2, '0')}</b>{name}</li>)}
    </ol>
  );
}

const stamp = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, '');

/** Share, add-to-calendar and favourite buttons. */
export function EventActions({ e }: { e: EventRow }) {
  const [note, setNote] = useState('');
  const [favourite, setFavourite] = useState(() => { try { return localStorage.getItem(`fav:${e.id}`) === '1'; } catch { return false; } });

  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: e.title, url: location.href });
      else { await navigator.clipboard.writeText(location.href); setNote('Link copied'); setTimeout(() => setNote(''), 2500); }
    } catch { /* the person closed the share sheet */ }
  }
  function calendar() {
    const start = new Date(e.starts_at);
    const clean = (s: string) => s.replace(/([,;\\])/g, '\\$1').replace(/\n/g, ' ');
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//QTicket//EN', 'BEGIN:VEVENT', `UID:${e.id}@qticket`, `DTSTAMP:${stamp(new Date())}`,
      `DTSTART:${stamp(start)}`, `DTEND:${stamp(new Date(start.getTime() + 2 * 3600000))}`, `SUMMARY:${clean(e.title)}`, `LOCATION:${clean(`${e.venue}, ${e.city}`)}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    link.download = `${e.title.replace(/[^a-z0-9]+/gi, '-')}.ics`;
    link.click();
    URL.revokeObjectURL(link.href);
  }
  function toggle() {
    setFavourite(!favourite);
    try { localStorage.setItem(`fav:${e.id}`, favourite ? '0' : '1'); } catch { /* private browsing */ }
  }
  return (
    <div className="row actions">
      <button className="btn s" onClick={share}>{note || <><Share2 size={16} aria-hidden /> Share</>}</button>
      <button className="btn s" onClick={calendar}><CalendarPlus size={16} aria-hidden /> Add to calendar</button>
      <button className="btn s" onClick={toggle} aria-pressed={favourite}><Heart size={16} fill={favourite ? 'currentColor' : 'none'} aria-hidden /> {favourite ? 'Saved' : 'Favourite'}</button>
    </div>
  );
}
