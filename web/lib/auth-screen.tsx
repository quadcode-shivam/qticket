'use client';
import Link from 'next/link';
import { useState } from 'react';
import { supabase } from './supabase';
import { Alert, Button, Field, loadProfile, Logo, type Profile } from './ui';
import { friendly } from './format';

const home = { buyer: '/', organiser: '/organiser', admin: '/admin', staff: '/' };

/** One sign-in / sign-up screen used by buyers, organisers and the admin. */
export function AuthScreen({ role, title, line, photo, signup }: { role: Profile['role']; title: string; line: string; photo: string; signup?: boolean }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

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
      setTimeout(() => { location.href = target; }, 600);
    } catch (e) { setError(friendly(e)); }
  }

  return (
    <div className="row" style={{ minHeight: '100vh', alignItems: 'stretch', gap: 0 }}>
      <section className="hero" style={{ flex: '1 1 480px', borderRadius: 0, minHeight: 280 }}>
        <img src={photo} alt="" />
        <div><Logo /><span style={{ fontSize: 18 }}>{line}</span></div>
      </section>
      <section className="col" style={{ flex: '1 1 420px', justifyContent: 'center', alignItems: 'center', padding: 28 }}>
        {done ? (
          <div className="col center pop"><img className="art" src="/illus/cheer.svg" alt="" width={300} /><h2>Signed in</h2><span className="muted">Opening your screen…</span></div>
        ) : (
          <form className="glass card col" style={{ width: 420, maxWidth: '100%', padding: 32 }} onSubmit={(e) => e.preventDefault()}>
            <img src={`/illus/${role === 'buyer' ? 'listener' : 'gate'}.svg`} alt="" style={{ width: 220, alignSelf: 'center' }} />
            <h1>{title}</h1>
            <Alert>{error}</Alert>
            {signup && <Field label="Full name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />}
            <Field label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            <Field label="Password (at least 8 characters)" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={signup ? 'new-password' : 'current-password'} />
            <Button type="submit" className="full" onClick={submit} disabled={!email || password.length < 8 || (!!signup && !name)}>{signup ? 'Create account' : 'Sign in'}</Button>
            {role === 'buyer' && <span className="muted">{signup ? <>Have an account? <Link href="/login">Sign in</Link></> : <>New here? <Link href="/signup">Create an account</Link></>}</span>}
            {role !== 'buyer' && <span className="muted">Accounts are created by the platform. <Link href="/">Back to site</Link></span>}
          </form>
        )}
      </section>
    </div>
  );
}
