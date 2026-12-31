'use client';
import { BarChart3, Bookmark, Building2, CalendarDays, CalendarPlus, CircleUserRound, Compass, IndianRupee, KeyRound, LayoutDashboard, LayoutGrid, LogIn, LogOut, MapPin, Plus, ReceiptText, RotateCcw, ScanLine, Search, Ticket, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { AppBar, Dock } from './dock';
import { supabase } from './supabase';
import { day, friendly, money } from './format';
import { AnimatedBadge } from '@/vendor/beui/components/motion/animated-badge';
import { AnimatedNumber } from '@/vendor/beui/components/motion/animated-number';
import { toast } from '@/vendor/beui/components/motion/animated-toast-stack/toast-store';
import { CenterMorphModal, CenterMorphModalContent } from '@/vendor/beui/components/motion/center-morph-modal';
import { CommandPalette } from '@/vendor/beui/components/motion/command-palette';

export type Profile = { id: string; email: string; full_name: string; role: 'admin' | 'organiser' | 'staff' | 'buyer'; organiser_id: string | null; disabled: boolean };

export async function loadProfile(): Promise<Profile | null> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) return null;
  const { data: p } = await supabase.from('profiles').select('*').eq('id', data.session.user.id).single();
  return p as Profile | null;
}

/** undefined = still checking, null = signed out. */
export function useProfile() {
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  useEffect(() => { loadProfile().then(setProfile, () => setProfile(null)); }, []);
  return profile;
}

/** Loads data, keeps error and loading state, and can reload. */
export function useData<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const reload = useCallback(async () => {
    try { setData(await load()); setError(''); } catch (e) { setError(friendly(e)); }
  }, deps);
  useEffect(() => { reload(); }, [reload]);
  return { data, error, reload };
}

/** Turns a Supabase response into data or a thrown error. */
export async function must<T = any>(query: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  const { data, error } = await query;
  if (error) throw error;
  return data as T;
}

export const Logo = () => <Link href="/" className="logo"><img src="/logo.png" alt="" /><span><i>Q</i>Ticket</span></Link>;
export const Spinner = ({ big }: { big?: boolean }) => <span className={big ? 'spinner big' : 'spinner'} role="status" aria-label="Loading" />;
export const Chip = ({ kind = '', children }: { kind?: string; children: React.ReactNode }) => <span className={`chip ${kind}`}>{children}</span>;
export const Alert = ({ children }: { children: React.ReactNode }) => children ? <div className="alert shake" role="alert">{children}</div> : null;
export const Loading = () => (
  <div className="grid" role="status" aria-label="Loading">{[1, 2, 3].map((i) => <div key={i} className="skcard"><div className="sk pic" /><div className="sk line" /><div className="sk line short" /></div>)}</div>
);
export const Card = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => <div className={`glass card col ${className}`}>{children}</div>;
export const Stat = ({ label, value, note }: { label: string; value: React.ReactNode; note?: string }) => {
  const Icon = /^(net|gross|returned)/i.test(label) ? IndianRupee : /refund/i.test(label) ? RotateCcw : /ticket|sold|check/i.test(label) ? Ticket : /organiser/i.test(label) ? Building2 : /user/i.test(label) ? Users : /event/i.test(label) ? CalendarDays : IndianRupee;
  // "12" and "₹1,200" count up; anything else ("3 / 60") is shown as it is
  const count = typeof value === 'number' ? value : typeof value === 'string' && /^₹?[\d,]+$/.test(value) ? Number(value.replace(/[₹,]/g, '')) : null;
  const rupees = typeof value === 'string' && value.startsWith('₹');
  return (
    <div className="glass card stat">
      <span className="badge"><Icon size={20} aria-hidden /></span>
      <div><span className="muted">{label}</span><b>{count === null ? value : <AnimatedNumber value={count} format={(n) => (rupees ? '₹' : '') + Math.round(n).toLocaleString('en-IN')} />}</b><span className="muted">{note}</span></div>
    </div>
  );
};

/** A full "state" screen: picture, title, text, actions. */
/** States that get a full illustration; the others keep their small icon. */
const scenes: Record<string, string> = { search: 'search', ticket: 'listener', cal: 'concert', coins: 'refund', ticketok: 'cheer', people: 'party', cardx: 'search' };

export function State({ art, title, text, children }: { art: string; title: string; text?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="glass card col center up" style={{ padding: 44 }}>
      <img className="art pop" src={scenes[art] ? `/illus/${scenes[art]}.svg` : `/art/${art}.png`} alt="" style={{ width: scenes[art] ? 320 : 160, maxWidth: '100%' }} />
      <h2 style={{ fontSize: 24 }}>{title}</h2>
      {text && <div className="muted" style={{ maxWidth: 460 }}>{text}</div>}
      <div className="row" style={{ justifyContent: 'center' }}>{children}</div>
    </div>
  );
}

export function Field({ label, children, ...input }: { label: string; children?: React.ReactNode } & React.InputHTMLAttributes<HTMLInputElement>) {
  return <label className="field">{label}{children ?? <input {...input} />}</label>;
}

/** Button that shows a spinner and cannot be double clicked while its action runs. */
export function Button({ onClick, children, className = '', disabled, type = 'button' }:
  { onClick?: () => unknown; children: React.ReactNode; className?: string; disabled?: boolean; type?: 'button' | 'submit' }) {
  const [busy, setBusy] = useState(false);
  return (
    <button type={type} className={`btn ${className} ${busy ? 'working' : ''}`} disabled={disabled || busy} aria-busy={busy}
      onClick={onClick && (async () => { setBusy(true); try { await onClick(); } finally { setBusy(false); } })}>
      {busy && <Spinner />}{children}
    </button>
  );
}

export function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <CenterMorphModal open onOpenChange={(open) => { if (!open) onClose(); }}>
      <CenterMorphModalContent ariaLabel={title} className="modal col">
        <h2>{title}</h2>
        {children}
      </CenterMorphModalContent>
    </CenterMorphModal>
  );
}

/** Messages stack at the top of the screen; <Toaster /> in the root layout draws them. */
export function useToast() {
  return {
    node: null,
    ok: (text: string) => { toast.success(text); },
    fail: (e: unknown) => { toast.error(friendly(e)); },
  };
}

export type EventRow = { id: string; organiser_id: string; title: string; description: string; category: string; venue: string; city: string; image_url: string; starts_at: string; status: 'draft' | 'live' | 'cancelled';
  tiers: { id: string; name: string; price_paise: number; row_count: number; seats_per_row: number }[] };
export const statusChip = (s: string) => {
  const kind: Record<string, string> = { live: 'ok', paid: 'ok', succeeded: 'ok', valid: 'ok', approved: 'ok', cancelled: 'bad', failed: 'bad', suspended: 'bad', void: 'bad', pending: 'warn', processing: 'warn', refund_pending: 'warn' };
  const tone = ({ ok: 'success', bad: 'danger', warn: 'warning' } as const)[kind[s] as 'ok' | 'bad' | 'warn'] ?? 'neutral';
  return <AnimatedBadge status={tone} size="sm">{s.replace('_', ' ')}</AnimatedBadge>;
};

const part = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', ...o });

/** Picture card with a floating white strip: date, title, place and starting price. */
export function EventCard({ e }: { e: EventRow }) {
  const from = e.tiers?.length ? Math.min(...e.tiers.map((t) => t.price_paise)) : 0;
  const [saved, setSaved] = useState(false);
  useEffect(() => { try { setSaved(localStorage.getItem(`fav:${e.id}`) === '1'); } catch { /* private browsing */ } }, [e.id]);
  const save = () => { setSaved(!saved); try { localStorage.setItem(`fav:${e.id}`, saved ? '0' : '1'); } catch { /* private browsing */ } };
  return (
    <motion.article className="event" initial={{ opacity: 0, y: 24, filter: 'blur(10px)' }} whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.45 }}>
      <Link href={`/events/${e.id}`}>
        <img src={e.image_url} alt="" />
        <span className="tag">{e.status === 'cancelled' ? 'Cancelled' : e.category}</span>
        <span className="strip">
          <b className="datedot">{part(e.starts_at, { day: 'numeric' })}<small>{part(e.starts_at, { month: 'short' })}</small></b>
          <span className="what"><strong>{e.title}</strong><small><MapPin size={12} aria-hidden /> {e.venue}{e.city && `, ${e.city}`}</small></span>
          <em>{money(from)}</em>
        </span>
      </Link>
      <button type="button" className="round save" onClick={save} aria-pressed={saved} aria-label={saved ? `Remove ${e.title} from saved` : `Save ${e.title}`}><Bookmark size={17} fill={saved ? 'currentColor' : 'none'} aria-hidden /></button>
    </motion.article>
  );
}

function SiteFooter() {
  return (
    <footer className="footer">
      <div className="about"><Logo /><span className="muted">Reserved seats for live events. A demo project: events are sample data and payments run in test mode.</span></div>
      <nav aria-label="Browse"><strong>Browse</strong><Link href="/events">All events</Link><Link href="/events?category=Music">Music</Link><Link href="/events?category=Sports">Sports</Link><Link href="/events?category=Comedy">Comedy</Link></nav>
      <nav aria-label="Account"><strong>Account</strong><Link href="/tickets">My tickets</Link><Link href="/profile">Profile</Link><Link href="/login">Sign in</Link><Link href="/signup">Create account</Link></nav>
      <nav aria-label="Organisers"><strong>Organisers</strong><Link href="/organiser/login">Organiser sign in</Link><Link href="/admin/login">Admin</Link></nav>
    </footer>
  );
}

/** Public and buyer pages. */
export function BuyerPage({ children, kicker, title, back }: { children: React.ReactNode; kicker?: string; title?: string; back?: React.ReactNode }) {
  const profile = useProfile();
  const path = usePathname();
  const auto = path === '/' ? ['Find events in', 'India'] : path.endsWith('/seats') ? ['Step 1 of 3', 'Select seats'] : path.startsWith('/events') ? ['Discover', 'All events'] : path.startsWith('/tickets') ? ['Your bookings', 'My tickets']
    : path.startsWith('/profile') ? ['Your account', 'Profile'] : path.startsWith('/checkout') ? ['Almost there', 'Checkout'] : ['QTicket', 'Ticket'];
  const home = profile?.role === 'organiser' ? '/organiser' : profile?.role === 'admin' ? '/admin' : null;
  const router = useRouter();
  useEffect(() => { // Ctrl/⌘ K: jump to the search box
    const key = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'k') return;
      e.preventDefault();
      const box = document.querySelector<HTMLInputElement>('.bigsearch input');
      if (box) box.focus(); else router.push('/events');
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [router]);
  return (
    <div className="wrap">
      <AppBar kicker={kicker ?? (title ? undefined : auto[0])} title={title ?? auto[1]} back={back ?? <Link href="/" className="brandmark" aria-label="QTicket home"><img src="/logo.png" alt="" /></Link>}>
        {profile?.role === 'staff' && <Chip>Gate staff: use the Android app</Chip>}
        {home && <Link className="btn s" href={home}>Open dashboard</Link>}
        <Link className="round" href="/events" aria-label="Search events"><Search size={19} aria-hidden /></Link>
        {profile === null ? <Link className="btn" href="/login"><LogIn size={16} aria-hidden /> Sign in</Link>
          : <Link className="round" href="/profile" aria-label="Your profile"><CircleUserRound size={20} aria-hidden /></Link>}
      </AppBar>
      {children}
      <SiteFooter />
      <Dock left={[{ href: '/', label: 'Discover', icon: Compass }, { href: '/events', label: 'Explore', icon: LayoutGrid }]}
        centre={{ href: '/events', label: 'Book tickets', icon: Plus }}
        right={[{ href: '/tickets', label: 'Tickets', icon: Ticket }, { href: '/profile', label: 'Profile', icon: CircleUserRound }]} />
    </div>
  );
}

/**
 * Screen guard for signed-in pages. This is only for a friendly UI:
 * the real protection is Row Level Security and the checks inside the database.
 */
export function Guard({ role, login, children }: { role: Profile['role']; login: string; children: (p: Profile) => React.ReactNode }) {
  const profile = useProfile();
  const router = useRouter();
  const path = usePathname();
  useEffect(() => { if (profile === null) router.replace(`${login}?next=${encodeURIComponent(path)}`); }, [profile, login, path, router]);
  if (!profile) return <div className="wrap center"><Spinner big /></div>;
  if (profile.role !== role || profile.disabled) {
    return (
      <div className="wrap">
        <State art="shield" title="You don't have access to this page" text={`Signed in as ${profile.email} (${profile.role}).`}>
          <Link className="btn" href="/">Go to home</Link>
          <Button className="s" onClick={async () => { await supabase.auth.signOut(); location.href = login; }}>Sign in with another account</Button>
        </State>
      </div>
    );
  }
  return <>{children(profile)}</>;
}

const pages = {
  organiser: [['/organiser', 'Dashboard', LayoutDashboard], ['/organiser/events', 'Events', CalendarDays], ['/organiser/bookings', 'Bookings', ReceiptText],
    ['/organiser/reports', 'Reports', BarChart3], ['/organiser/staff', 'Gate staff', ScanLine], ['/organiser/refunds', 'Refunds', RotateCcw], ['/set-password', 'Password', KeyRound]],
  admin: [['/admin', 'Dashboard', LayoutDashboard], ['/admin/organisers', 'Organisers', Building2], ['/admin/users', 'Users', Users],
    ['/admin/events', 'Events', CalendarDays], ['/admin/analytics', 'Analytics', BarChart3], ['/set-password', 'Password', KeyRound]],
} as const;

/** Layout for the organiser and admin dashboards: title bar on top, floating menu below. */
function Shell({ role, title, actions, me, children }: { role: 'organiser' | 'admin'; title: string; actions?: React.ReactNode; me: Profile; children: React.ReactNode }) {
  const path = usePathname();
  const [find, setFind] = useState(false); // the page finder (Ctrl/⌘ K)
  const router = useRouter();
  const [waiting, setWaiting] = useState(0); // refunds not yet returned
  useEffect(() => {
    if (role === 'organiser') supabase.from('refunds').select('id', { count: 'exact', head: true }).neq('status', 'succeeded').then(({ count }) => setWaiting(count ?? 0));
  }, [role, path]);
  const signOut = async () => { await supabase.auth.signOut(); location.href = `/${role}/login`; };
  const all = pages[role].map(([href, label, icon]) => ({ href, label, icon, count: href.endsWith('/refunds') ? waiting : 0 }));
  const centre = role === 'organiser' ? { href: '/organiser/events/new', label: 'Create event', icon: Plus } : { href: '/admin/events', label: 'Events', icon: CalendarPlus };
  const rest = all.slice(3).filter((p) => p.href !== centre.href);
  return (
    <div className="wrap shell">
      <AppBar kicker={`${role === 'admin' ? 'Platform admin' : 'Organiser'} · ${me.full_name || me.email}`} title={title} back={<Link href={`/${role}`} className="brandmark" aria-label="QTicket dashboard"><img src="/logo.png" alt="" /></Link>}>
        <button type="button" className="round" onClick={() => setFind(true)} aria-label="Find a page"><Search size={19} aria-hidden /></button>
        <button type="button" className="round" onClick={signOut} aria-label="Sign out"><LogOut size={19} aria-hidden /></button>
      </AppBar>
      <CommandPalette open={find} onOpenChange={setFind} placeholder="Find a page or action" items={[
        ...all.map(({ href, label, icon }) => ({ id: href, label, group: 'Pages', icon, onSelect: () => router.push(href) })),
        ...(role === 'organiser' ? [{ id: 'new', label: 'Create event', group: 'Actions', icon: CalendarDays, onSelect: () => router.push('/organiser/events/new') }] : []),
        { id: 'out', label: 'Sign out', group: 'Actions', icon: LogOut, onSelect: signOut },
      ]} />
      <main className="main">
        {actions && <div className="row end pagehead">{actions}</div>}
        {children}
      </main>
      <Dock left={all.slice(0, 2)} centre={centre} right={all.slice(2, 3)} more={[...rest, { label: 'Sign out', icon: LogOut, onClick: signOut }]} />
    </div>
  );
}

export function Dashboard({ role, title, actions, children }: { role: 'organiser' | 'admin'; title: string; actions?: React.ReactNode; children: (p: Profile) => React.ReactNode }) {
  return <Guard role={role} login={`/${role}/login`}>{(p) => <Shell role={role} title={title} actions={actions} me={p}>{children(p)}</Shell>}</Guard>;
}
