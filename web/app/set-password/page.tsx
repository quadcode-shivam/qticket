'use client';
import Link from 'next/link';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { friendly } from '@/lib/format';
import { AuthScene } from '@/lib/auth-scene';
import { Alert, Button, Field, Logo, Spinner, useProfile } from '@/lib/ui';

export default function SetPassword() {
  const profile = useProfile();
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  if (profile === undefined) return <div className="wrap center"><Spinner big /></div>;
  const back = profile?.role === 'organiser' ? '/organiser' : profile?.role === 'admin' ? '/admin' : '/';
  const strength = Math.min(100, a.length * 7 + (/\d/.test(a) ? 15 : 0) + (/[^A-Za-z0-9]/.test(a) ? 15 : 0));
  return (
    <div className="auth">
      <aside className="auth-art"><Logo /><AuthScene mood={done ? 'success' : error ? 'error' : a || b ? 'hide' : 'idle'} typed={0} /><p>Keep your account safe with a password only you know.</p></aside>
      <main className="auth-main"><div className="auth-form">
        <h1>Set your password</h1>
        {!profile ? <Link className="btn" href="/login">Sign in first</Link> : <>
          <span className="muted">{profile.email}</span>
          <Alert>{error}</Alert>
          {done && <span className="good">Password updated.</span>}
          <Field label="New password" type="password" value={a} onChange={(e) => setA(e.target.value)} />
          <div className="bar" aria-label="Password strength"><div style={{ width: strength + '%' }} /></div>
          <Field label="Confirm password" type="password" value={b} onChange={(e) => setB(e.target.value)} />
          <Button disabled={a.length < 8 || a !== b} onClick={async () => {
            const { error } = await supabase.auth.updateUser({ password: a });
            setError(error ? friendly(error) : ''); setDone(!error);
          }}>Save password</Button>
          <Link href={back}>Back</Link>
        </>}
      </div></main>
    </div>
  );
}
