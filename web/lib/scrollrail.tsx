'use client';
import { ChevronsUpDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

const PAD = 34; // keeps the circle and its bump inside the rounded ends of the bar

/** Desktop page scrollbar drawn like the side menu: black pill, a bump, and a pink circle to drag.
 *  Wheel and keyboard scrolling stay native; this only replaces the browser's own bar. */
export function ScrollRail() {
  const rail = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; top: number } | null>(null);
  const [pos, setPos] = useState({ at: 0, max: 0 });
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const root = document.documentElement;
    const read = () => {
      const max = root.scrollHeight - root.clientHeight;
      root.classList.toggle('railed', max > 0); // short pages keep their full width
      setPos({ at: max > 0 ? Math.min(1, root.scrollTop / max) : 0, max });
      setHeight(window.innerHeight - 24);
    };
    const watch = new ResizeObserver(read);
    watch.observe(document.body);
    window.addEventListener('scroll', read, { passive: true });
    window.addEventListener('resize', read);
    read();
    return () => {
      root.classList.remove('railed');
      watch.disconnect();
      window.removeEventListener('scroll', read);
      window.removeEventListener('resize', read);
    };
  }, []);

  if (pos.max <= 0) return null;
  const track = Math.max(1, height - PAD * 2);
  const to = (top: number) => window.scrollTo({ top, behavior: 'instant' });

  function down(e: React.PointerEvent) {
    e.preventDefault();
    rail.current!.setPointerCapture(e.pointerId);
    // A press away from the circle jumps there first, then drags from that point.
    const y = e.clientY - rail.current!.getBoundingClientRect().top;
    let top = window.scrollY;
    if (Math.abs(y - (PAD + pos.at * track)) > 18) {
      top = Math.min(1, Math.max(0, (y - PAD) / track)) * pos.max;
      window.scrollTo({ top, behavior: 'smooth' }); // glide there; dragging stays 1:1 with the hand
    }
    drag.current = { y: e.clientY, top };
  }

  return (
    <div
      ref={rail} className="scrollrail noprint" aria-hidden="true" onPointerDown={down}
      onPointerMove={(e) => { if (drag.current) to(drag.current.top + ((e.clientY - drag.current.y) * pos.max) / track); }}
      onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
    >
      <div className="railpill" />
      <div className="railmark" style={{ top: PAD + pos.at * track }}>
        <svg viewBox="0 0 100 40"><path d="M12 22C28 22 29 0 50 0S72 22 88 22V40H12Z" /></svg>
        <span className="railorb"><ChevronsUpDown size={15} /></span>
      </div>
    </div>
  );
}
