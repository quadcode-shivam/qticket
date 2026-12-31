'use client';
import { Ellipsis, type LucideIcon } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

export type DockItem = { href?: string; label: string; icon: LucideIcon; onClick?: () => void; count?: number };

/** The floating bar at the bottom: two places, a raised centre action, two more places (or a "More" sheet). */
export function Dock({ left, centre, right, more }: { left: DockItem[]; centre: DockItem; right: DockItem[]; more?: DockItem[] }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const on = (href?: string) => !!href && (href === '/' || href === '/admin' || href === '/organiser' ? path === href : path.startsWith(href));
  const item = ({ href, label, icon: Icon, onClick, count }: DockItem) => {
    const inside = <><Icon size={21} aria-hidden /><span>{label}</span>{!!count && <b className="count">{count}</b>}</>;
    return href
      ? <Link key={label} href={href} className={`dockitem ${on(href) ? 'on' : ''}`} aria-current={on(href) ? 'page' : undefined}>{inside}</Link>
      : <button key={label} type="button" className="dockitem" onClick={onClick}>{inside}</button>;
  };
  const Centre = centre.icon;
  const plus = <motion.span className="orb" whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.9, rotate: 90 }}><Centre size={26} aria-hidden /></motion.span>;
  return (
    <>
      <AnimatePresence>
        {open && more && (
          <>
            <motion.div key="back" className="menu-back dim" onClick={() => setOpen(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
            <motion.div key="sheet" className="docksheet" initial={{ opacity: 0, y: 40, filter: 'blur(8px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: 40 }}>
              {more.map(item)}
            </motion.div>
          </>
        )}
      </AnimatePresence>
      <nav className="dock noprint" aria-label="Main">
        <svg viewBox="0 0 420 96" preserveAspectRatio="none" aria-hidden="true"><path d="M37 22H140C166 22 170 0 210 0S254 22 280 22H383A37 37 0 0 1 383 96H37A37 37 0 0 1 37 22Z" /></svg>
        {left.map(item)}
        {centre.href
          ? <Link href={centre.href} className="dockcentre" aria-label={centre.label}>{plus}</Link>
          : <button type="button" className="dockcentre" aria-label={centre.label} onClick={centre.onClick}>{plus}</button>}
        {right.map(item)}
        {more && <button type="button" className={`dockitem ${more.some((m) => on(m.href)) ? 'on' : ''}`} onClick={() => setOpen(!open)} aria-expanded={open}><Ellipsis size={21} aria-hidden /><span>More</span></button>}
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
