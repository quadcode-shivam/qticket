'use client';
import { useState } from 'react';
import { api, supabase } from '@/lib/supabase';
import { Alert, Button, Dashboard, Loading, must, statusChip, useData, useToast, type Profile } from '@/lib/ui';

function Body({ me }: { me: Profile }) {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [role, setRole] = useState('all');
  const { data, error, reload } = useData(() => must<Profile[]>(supabase.from('profiles').select('*').order('created_at').limit(500)));
  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Loading />;
  const rows = data.filter((u) => (role === 'all' || u.role === role) && `${u.full_name} ${u.email}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <div className="row">
        <label className="field">Search<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or email" /></label>
        <label className="field">Role<select value={role} onChange={(e) => setRole(e.target.value)}>{['all', 'buyer', 'organiser', 'staff', 'admin'].map((r) => <option key={r}>{r}</option>)}</select></label>
      </div>
      <div className="glass table-wrap"><table>
        <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>{rows.map((u) => (
          <tr key={u.id}><th>{u.full_name || '—'}</th><td>{u.email}</td><td>{u.role}</td><td>{statusChip(u.disabled ? 'suspended' : 'approved')}</td>
            <td>{u.id !== me.id && <Button className={u.disabled ? 's' : 'd'} onClick={async () => {
              try { await api('/api/admin', { userId: u.id, disabled: !u.disabled }, 'PATCH'); toast.ok('Saved'); await reload(); } catch (e) { toast.fail(e); }
            }}>{u.disabled ? 'Enable' : 'Disable'}</Button>}</td></tr>
        ))}</tbody>
      </table></div>
      {toast.node}
    </>
  );
}

export default function Page() {
  return <Dashboard role="admin" title="Users">{(p) => <Body me={p} />}</Dashboard>;
}
