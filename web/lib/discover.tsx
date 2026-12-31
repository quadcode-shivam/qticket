'use client';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { EventCard, type EventRow } from './ui';

export const cheapest = (e: EventRow) => Math.min(...e.tiers.map((t) => t.price_paise));

/** [category, cover image, number of events] for each category on sale. */
export const categories = (events: EventRow[]) => [...new Set(events.map((e) => e.category))].sort().map((name) => {
  const mine = events.filter((e) => e.category === name);
  return [name, mine[0].image_url, mine.length] as const;
});

/** A titled, side-scrolling row of events. Hidden when there is nothing to show. */
export function Rail({ small, big, accent, events, href }: { small?: string; big?: string; accent?: string; events: EventRow[]; href?: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false); // arrows only when there is something to scroll to
  useEffect(() => {
    const check = () => setScrolls(!!track.current && track.current.scrollWidth > track.current.clientWidth + 2);
    check();
    addEventListener('resize', check);
    return () => removeEventListener('resize', check);
  }, [events.length]);
  const move = (direction: number) => track.current?.scrollBy({ left: direction * track.current.clientWidth * 0.85, behavior: 'smooth' });
  if (!events.length) return null;
  return (
    <section className="col">
      <div className="row between">
        <div>{big && <><span className="eyebrow">{small}</span><h2 className="display">{big} <em>{accent}</em></h2></>}</div>
        <div className="row">
          {href && <Link href={href}>See all <ArrowRight size={14} aria-hidden /></Link>}
          {scrolls && <>
          <button className="arrow" onClick={() => move(-1)} aria-label="Scroll left"><ChevronLeft size={22} aria-hidden /></button>
          <button className="arrow" onClick={() => move(1)} aria-label="Scroll right"><ChevronRight size={22} aria-hidden /></button>
          </>}
        </div>
      </div>
      <div className="rail" ref={track}>{events.map((e) => <EventCard key={e.id} e={e} />)}</div>
    </section>
  );
}

/** A range input with the chosen value shown in a bubble above the handle. */
export function Slider({ label, min, max, step, value, onChange, format }: { label: string; min: number; max: number; step: number; value: number; onChange: (n: number) => void; format: (n: number) => string }) {
  const position = (value - min) / (max - min || 1);
  const [tilt, setTilt] = useState(0);
  const last = useRef({ value, time: 0 });
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined);
  function move(next: number) {
    const now = performance.now();
    const speed = (next - last.current.value) / (max - min || 1) / Math.max(16, now - last.current.time);
    last.current = { value: next, time: now };
    setTilt(Math.max(-18, Math.min(18, -speed * 6000)));
    clearTimeout(settle.current);
    settle.current = setTimeout(() => setTilt(0), 140);
    onChange(next);
  }
  return (
    <label className="slider" style={{ '--p': position, '--tilt': `${tilt}deg` } as React.CSSProperties}>
      <span>{label}</span>
      <span className="rangebox">
        <output>{format(value)}</output>
        <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => move(Number(e.target.value))} aria-label={label} aria-valuetext={format(value)} />
      </span>
      <span className="ends"><span>{format(min)}</span><span>{format(max)}</span></span>
    </label>
  );
}

/** Poster slider: the chosen event is large in the middle, its neighbours lean back on both sides. */
export function Coverflow({ events }: { events: EventRow[] }) {
  const [at, setAt] = useState(0);
  const [paused, setPaused] = useState(false);
  const n = events.length;
  useEffect(() => {
    if (paused || n < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => setAt((i) => (i + 1) % n), 3500);
    return () => clearInterval(t);
  }, [paused, n]);
  if (!n) return null;
  const current = events[at % n];
  return (
    <section className="coverflow" aria-roledescription="carousel" aria-label="Featured events" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <div className="deck">
        {events.map((e, i) => {
          let off = (i - at + n) % n;
          if (off > n / 2) off -= n;
          if (Math.abs(off) > 2) return null;
          return (
            <button key={e.id} className="poster" style={{ '--o': off, '--a': Math.abs(off) } as React.CSSProperties} onClick={() => setAt(i)} aria-label={e.title} aria-current={off === 0}>
              <img src={e.image_url} alt="" />
            </button>
          );
        })}
      </div>
      <div className="row caption">
        <button className="arrow" onClick={() => setAt((at - 1 + n) % n)} aria-label="Previous event"><ChevronLeft size={22} aria-hidden /></button>
        <div><strong>{current.title}</strong><span className="muted">{current.venue}, {current.city}</span></div>
        <button className="arrow" onClick={() => setAt((at + 1) % n)} aria-label="Next event"><ChevronRight size={22} aria-hidden /></button>
      </div>
      <Link className="btn round" href={`/events/${current.id}`}>Book this event <ArrowRight size={16} aria-hidden /></Link>
    </section>
  );
}
