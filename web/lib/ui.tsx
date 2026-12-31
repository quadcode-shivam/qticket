'use client';
import { X } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';
import { day, friendly, money } from './format';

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
export const Loading = () => <div className="grid">{[1, 2, 3].map((i) => <div key={i} className="sk" />)}</div>;
export const Card = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => <div className={`glass card col ${className}`}>{children}</div>;
export const Stat = ({ label, value, note }: { label: string; value: React.ReactNode; note?: string }) =>
  <div className="glass card stat"><span className="muted">{label}</span><b>{value}</b><span className="muted">{note}</span></div>;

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
    <button type={type} className={`btn ${className}`} disabled={disabled || busy}
      onClick={onClick && (async () => { setBusy(true); try { await onClick(); } finally { setBusy(false); } })}>
      {busy && <Spinner />}{children}
    </button>
  );
}

export function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal col pop" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="row between"><h2>{title}</h2><button className="btn g" onClick={onClose} aria-label="Close"><X size={16} aria-hidden /></button></div>
        {children}
      </div>
    </div>
  );
}

export function useToast() {
  const [msg, setMsg] = useState<{ text: string; err?: boolean }>();
  useEffect(() => { if (msg) { const t = setTimeout(() => setMsg(undefined), 3500); return () => clearTimeout(t); } }, [msg]);
  return {
    node: msg ? <div className={`toast up ${msg.err ? 'err' : ''}`} role="status">{msg.text}</div> : null,
    ok: (text: string) => setMsg({ text }),
    fail: (e: unknown) => setMsg({ text: friendly(e), err: true }),
  };
}

export type EventRow = { id: string; organiser_id: string; title: string; description: string; category: string; venue: string; city: string; image_url: string; starts_at: string; status: 'draft' | 'live' | 'cancelled';
  tiers: { id: string; name: string; price_paise: number; row_count: number; seats_per_row: number }[] };
export const statusChip = (s: string) => {
  const kind: Record<string, string> = { live: 'ok', paid: 'ok', succeeded: 'ok', valid: 'ok', approved: 'ok', cancelled: 'bad', failed: 'bad', suspended: 'bad', void: 'bad', pending: 'warn', processing: 'warn', refund_pending: 'warn' };
  return <Chip kind={kind[s] ?? ''}>{s.replace('_', ' ')}</Chip>;
};

export function EventCard({ e }: { e: EventRow }) {
  const from = e.tiers?.length ? Math.min(...e.tiers.map((t) => t.price_paise)) : 0;
  return (
    <Link href={`/events/${e.id}`} className="glass event">
      <img src={e.image_url} alt="" />
      <div className="card col" style={{ gap: 6 }}>
        <Chip kind={e.status === 'cancelled' ? 'bad' : ''}>{e.status === 'cancelled' ? 'Cancelled' : day(e.starts_at)}</Chip>
        <strong>{e.title}</strong>
        <span className="muted">{e.venue}{e.city && `, ${e.city}`}</span>
        <strong>From {money(from)}</strong>
      </div>
    </Link>
  );
}

/** Public and buyer pages. */
export function BuyerPage({ children }: { children: React.ReactNode }) {
  const profile = useProfile();
  const path = usePathname();
  const links: [string, string][] = [['/', 'Home'], ['/events', 'Explore'], ['/tickets', 'My tickets'], ['/profile', 'Profile']];
  const home = profile?.role === 'organiser' ? '/organiser' : profile?.role === 'admin' ? '/admin' : null;
  return (
    <div className="wrap">
      <header className="glass header">
        <Logo />
        <nav aria-label="Main" className="row" style={{ gap: 4 }}>
          {links.map(([href, label]) => <Link key={href} href={href} className={`navlink ${path === href ? 'on' : ''}`}>{label}</Link>)}
        </nav>
        <form className="headsearch" role="search" action="/events">
          <input name="q" placeholder="Search events" aria-label="Search events" />
        </form>
        {profile === null && <Link className="btn" href="/login">Sign in</Link>}
        {home && <Link className="btn s" href={home}>Open dashboard</Link>}
        {profile?.role === 'buyer' && <Link className="btn s" href="/profile">{profile.full_name || profile.email}</Link>}
        {profile?.role === 'staff' && <Chip>Gate staff: use the Android app</Chip>}
      </header>
      {children}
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

const menus = {
  organiser: [['/organiser', 'Dashboard'], ['/organiser/events', 'Events'], ['/organiser/bookings', 'Bookings'], ['/organiser/staff', 'Gate staff'], ['/organiser/reports', 'Reports'], ['/organiser/refunds', 'Refunds'], ['/set-password', 'Password']],
  admin: [['/admin', 'Dashboard'], ['/admin/organisers', 'Organisers'], ['/admin/events', 'Events'], ['/admin/users', 'Users'], ['/admin/analytics', 'Analytics'], ['/set-password', 'Password']],
};

/** Sidebar layout for the organiser and admin dashboards. */
export function Dashboard({ role, title, actions, children }: { role: 'organiser' | 'admin'; title: string; actions?: React.ReactNode; children: (p: Profile) => React.ReactNode }) {
  const path = usePathname();
  const login = `/${role}/login`;
  return (
    <Guard role={role} login={login}>
      {(p) => (
        <div className="shell">
          <nav className="sidebar" aria-label="Main">
            <div style={{ padding: '0 8px 18px' }}><Logo /></div>
            {menus[role].map(([href, label]) => {
              const on = href === `/${role}` ? path === href : path.startsWith(href);
              return <Link key={href} href={href} className={`item ${on ? 'on' : ''}`}>{label}</Link>;
            })}
            <button className="btn g" onClick={async () => { await supabase.auth.signOut(); location.href = login; }}>Sign out</button>
          </nav>
          <main className="main">
            <div className="row between"><h1>{title}</h1><div className="row">{actions}<span className="muted">{p.full_name || p.email}<br />{role === 'admin' ? 'Platform admin' : 'Organiser'}</span></div></div>
            {children(p)}
          </main>
        </div>
      )}
    </Guard>
  );
}
