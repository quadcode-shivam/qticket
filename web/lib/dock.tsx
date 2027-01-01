'use client';
import { Ellipsis, type LucideIcon } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

export type DockItem = { href?: string; label: string; icon: LucideIcon; onClick?: () => void; count?: number };

// Every page draws its own menu, so remember where the circle was: it then slides from there to the new tab.
let lastSpot: number | null = null;
let lastPicked = ''; // the tab last tapped, for when two tabs lead to the same page

/** The floating bar at the bottom. The big circle and the bump under it follow the active tab. */
export function Dock({ left, centre, right, more }: { left: DockItem[]; centre: DockItem; right: DockItem[]; more?: DockItem[] }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const on = (href?: string) => !!href && (href === '/' || href === '/admin' || href === '/organiser' ? path === href : path.startsWith(href));

  const moreTab: DockItem = { label: 'More', icon: Ellipsis, onClick: () => setOpen(!open) };
  const tabs = [...left, centre, ...right, ...(more ? [moreTab] : [])];
  // The longest matching address wins: /organiser/events/new is "Create", not "Events".
  const best = Math.max(0, ...tabs.map((t) => (on(t.href) ? t.href!.length : 0)));
  const matches = tabs.flatMap((t, i) => (best && on(t.href) && t.href!.length === best ? [i] : []));
  let active = matches.find((i) => tabs[i].label === lastPicked) ?? matches[0] ?? -1;
  if (more && (open || (active < 0 && more.some((m) => on(m.href))))) active = tabs.length - 1;

  const [spot, setSpot] = useState(() => lastSpot ?? active);
  useEffect(() => {
    const frame = requestAnimationFrame(() => { setSpot(active); lastSpot = active; });
    return () => cancelAnimationFrame(frame);
  }, [active]);
  const Active = spot >= 0 ? tabs[spot]?.icon : undefined;

  const item = ({ href, label, icon: Icon, onClick, count }: DockItem, current: boolean) => {
    // "flyout" is the button that grows out of the side menu on hover (desktop only).
    const inside = <><Icon size={21} aria-hidden /><span>{label}</span>{!!count && <b className="count">{count}</b>}<i className="flyout" aria-hidden="true"><Icon size={21} />{label}</i></>;
    const cls = `dockitem ${current ? 'on' : ''}`;
    return href
      ? <Link key={label} href={href} className={cls} aria-current={current ? 'page' : undefined} onClick={() => { lastPicked = label; }}>{inside}</Link>
      : <button key={label} type="button" className={cls} onClick={onClick} aria-expanded={label === 'More' ? open : undefined}>{inside}</button>;
  };
  return (
    <>
      <AnimatePresence>
        {open && more && (
          <>
            <motion.div key="back" className="menu-back dim" onClick={() => setOpen(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
            <motion.div key="sheet" className="docksheet" initial={{ opacity: 0, y: 40, filter: 'blur(8px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: 40 }}>
              {more.map((m) => item(m, on(m.href)))}
            </motion.div>
          </>
        )}
      </AnimatePresence>
      <nav className="dock noprint" aria-label="Main" style={{ '--n': tabs.length, '--i': Math.max(spot, 0) } as React.CSSProperties}>
        <div className="dockpill" aria-hidden="true" />
        {Active && (
          <div className="dockmark" aria-hidden="true">
            <svg viewBox="0 0 100 40"><path d="M12 22C28 22 29 0 50 0S72 22 88 22V40H12Z" /></svg>
            <motion.span key={spot} className="orb" initial={{ scale: 0.4, rotate: -60 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 20 }}>
              <Active size={25} />
            </motion.span>
          </div>
        )}
        {tabs.map((t, i) => item(t, i === active))}
      </nav>
    </>
  );
}

/** Small grey line over a large slanted one, with round buttons on the right. */
export function AppBar({ kicker, title, back, children }: { kicker?: string; title: string; back?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="appbar noprint">
      {back}
      <div className="apptitle">{kicker && <span>{kicker}</span>}<h1>{title}</h1></div>
      <div className="row appactions">{children}</div>
    </header>
  );
}
