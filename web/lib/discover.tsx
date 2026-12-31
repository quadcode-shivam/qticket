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
export function Rail({ small, big, accent, events, href }: { small: string; big: string; accent: string; events: EventRow[]; href?: string }) {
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
        <div><span className="eyebrow">{small}</span><h2 className="display">{big} <em>{accent}</em></h2></div>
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
  return (
    <label className="slider" style={{ '--p': position } as React.CSSProperties}>
      <span>{label}</span>
      <span className="rangebox">
        <output>{format(value)}</output>
        <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label={label} aria-valuetext={format(value)} />
      </span>
      <span className="ends"><span>{format(min)}</span><span>{format(max)}</span></span>
    </label>
  );
}
