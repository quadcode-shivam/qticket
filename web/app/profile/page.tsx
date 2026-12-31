'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { BuyerPage, Button, Card, Field, Guard, useToast, type Profile } from '@/lib/ui';

function Me({ p }: { p: Profile }) {
  const [name, setName] = useState(p.full_name);
  const toast = useToast();
  useEffect(() => setName(p.full_name), [p.full_name]);
  return (
    <Card>
      <Field label="Full name" value={name} onChange={(e) => setName(e.target.value)} />
      <Field label="Email" value={p.email} disabled />
      <Button onClick={async () => {
        const { error } = await supabase.from('profiles').update({ full_name: name }).eq('id', p.id);
        error ? toast.fail(error) : toast.ok('Profile saved');
      }}>Save</Button>
      <Link className="btn s" href="/tickets">My tickets</Link>
      <Link className="btn s" href="/set-password">Change password</Link>
      <Button className="d" onClick={async () => { await supabase.auth.signOut(); location.href = '/'; }}>Sign out</Button>
      {toast.node}
    </Card>
  );
}

export default function Page() {
  return <BuyerPage><div style={{ maxWidth: 480, width: '100%', margin: '0 auto' }} className="col"><h1>Profile</h1><Guard role="buyer" login="/login">{(p) => <Me p={p} />}</Guard></div></BuyerPage>;
}
