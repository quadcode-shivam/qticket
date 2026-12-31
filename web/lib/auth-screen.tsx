'use client';
import { LogIn, Mail, User, UserPlus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { AuthScene, type Mood } from './auth-scene';
import { supabase } from './supabase';
import { PasswordReveal } from '@/vendor/beui/components/motion/password-reveal';
import { Alert, Button, loadProfile, Logo, type Profile } from './ui';
import { friendly } from './format';

const home = { buyer: '/', organiser: '/organiser', admin: '/admin', staff: '/' };

/** One sign-in / sign-up screen used by buyers, organisers and the admin. */
export function AuthScreen({ role, title, line, signup }: { role: Profile['role']; title: string; line: string; signup?: boolean }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [again, setAgain] = useState('');
  const [focus, setFocus] = useState<'' | 'email' | 'pw'>('');
  const [peek, setPeek] = useState(false); // is a password on show?

  async function submit() {
    setError('');
    try {
      if (signup) {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: name } } });
        if (error) throw error;
        if (!data.session) return setError('Account created. Confirm the email we sent you, then sign in.');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
      const profile = await loadProfile();
      if (!profile || profile.disabled) { await supabase.auth.signOut(); return setError('This account is disabled.'); }
      if (role !== 'buyer' && profile.role !== role) { await supabase.auth.signOut(); return setError(`This account is not ${role === 'admin' ? 'a platform admin' : 'an organiser'}.`); }
      setDone(true);
      const next = new URLSearchParams(location.search).get('next');
      const target = next?.startsWith('/') && !next.startsWith('//') ? next : home[profile.role];
      setTimeout(() => { location.href = target; }, 1400); // time to celebrate
    } catch (e) { setError(friendly(e)); }
  }

  const ready = !!email && password.length >= 8 && (!signup || (!!name && password === again));
  const mood: Mood = done ? 'success' : error ? 'error' : peek ? 'peek' : focus === 'pw' ? 'hide' : focus === 'email' ? 'email' : 'idle';

  return (
    <div className="auth">
      <aside className="auth-art">
        <Logo />
        <AuthScene mood={mood} typed={email.length} />
        <p>{line}</p>
      </aside>
      <main className="auth-main">
        {done ? (
          <div className="col center pop"><h2>Signed in</h2><span className="muted">Opening your screen…</span></div>
        ) : (
          <form className="auth-form" onSubmit={(e) => e.preventDefault()}
            onFocus={(e) => setFocus(e.target.closest('.pw') ? 'pw' : e.target.getAttribute('type') === 'email' ? 'email' : '')}
            onBlur={() => setFocus('')}
            onChange={() => setError('')}
            onClick={(e) => { const form = e.currentTarget; setTimeout(() => setPeek(!!form.querySelector('.pw [aria-pressed="true"]'))); }}>
            <h1>{title}</h1>
            <Alert>{error}</Alert>
            {signup && <label className="line"><span>Full name</span><input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /><User size={18} aria-hidden /></label>}
            <label className="line"><span>Email</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /><Mail size={18} aria-hidden /></label>
            <div className="line pw"><label htmlFor="pw">Password (at least 8 characters)</label><PasswordReveal id="pw" value={password} onValueChange={setPassword} autoComplete={signup ? 'new-password' : 'current-password'} /></div>
            {signup && <div className="line pw"><label htmlFor="pw2">Confirm password</label><PasswordReveal id="pw2" value={again} onValueChange={setAgain} autoComplete="new-password" /></div>}
            {signup && !!again && password !== again && <span className="bad">The two passwords are different.</span>}
            <Button type="submit" className="full round" onClick={submit} disabled={!ready}>{signup ? <><UserPlus size={17} aria-hidden /> Create account</> : <><LogIn size={17} aria-hidden /> Sign in</>}</Button>
            {role === 'buyer' && <span className="muted">{signup ? <>Have an account? <Link href="/login">Sign in</Link></> : <>New here? <Link href="/signup">Create an account</Link></>}</span>}
            {role !== 'buyer' && <span className="muted">Accounts are created by the platform. <Link href="/">Back to site</Link></span>}
          </form>
        )}
      </main>
    </div>
  );
}
