'use client';
import { Ban, Check, Copy, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { api, supabase } from '@/lib/supabase';
import { ImportButton } from '@/lib/import';
import { postJobs } from '@/lib/jobs';
import { DataTable } from '@/lib/table';
import { HoldButton, Menu } from '@/lib/motion';
import { Alert, Button, Dashboard, Field, Loading, Modal, must, statusChip, useData, useToast, type Profile } from '@/lib/ui';

const setDisabled = (u: Profile, disabled: boolean) => api('/api/admin', { userId: u.id, disabled }, 'PATCH');
const remove = (u: Profile) => api('/api/admin', { userId: u.id }, 'DELETE');

function Body({ me }: { me: Profile }) {
  const toast = useToast();
  const empty = { name: '', email: '', password: '', role: 'buyer', organiserId: '' };
  const [f, setF] = useState(empty);
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<Profile>();
  const [ask, setAsk] = useState<{ user: Profile; what: 'disable' | 'delete' }>();
  const { data, error, reload } = useData(async () => ({
    users: await must<Profile[]>(supabase.from('profiles').select('*').order('created_at').limit(1000)),
    orgs: await must<{ id: string; name: string }[]>(supabase.from('organisers').select('id, name').eq('status', 'approved').order('name')),
  }));
  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Loading />;

  async function run(work: () => Promise<unknown>, message: string) {
    try { await work(); toast.ok(message); setAsk(undefined); setEdit(undefined); setOpen(false); await reload(); } catch (e) { toast.fail(e); }
  }
  const others = (u: Profile) => u.id !== me.id;
  return (
    <>
      <div className="row end">
        <ImportButton what="buyers" columns={['name', 'email', 'password']} example={[['Ravi Kumar', 'ravi@example.com', 'ChangeMe@123']]}
          plan={(rows) => postJobs(rows, '/api/admin', (r) => ({ kind: 'user', role: 'buyer', name: r.name, email: r.email, password: r.password }))} onDone={reload} />
        <button className="btn" onClick={() => { setF(empty); setOpen(true); }}><Plus size={16} aria-hidden /> Add user</button>
      </div>
      <DataTable rows={data.users} rowKey={(u) => u.id} filename="users" placeholder="Search name or email" onBulkDone={reload}
        filters={[{ label: 'Role', options: ['buyer', 'organiser', 'staff', 'admin'], match: (u, v) => u.role === v },
          { label: 'Status', options: ['active', 'disabled'], match: (u, v) => u.disabled === (v === 'disabled') }]}
        bulk={[
          { label: 'Enable', icon: <Check size={16} aria-hidden />, when: (u) => u.disabled, run: (u) => setDisabled(u, false) },
          { label: 'Disable', icon: <Ban size={16} aria-hidden />, danger: true, when: (u) => others(u) && !u.disabled, run: (u) => setDisabled(u, true) },
          { label: 'Delete', icon: <Trash2 size={16} aria-hidden />, danger: true, when: others, run: remove },
        ]}
        columns={[
          { label: 'Name', value: (u) => u.full_name || '—' },
          { label: 'Email', value: (u) => u.email },
          { label: 'Role', value: (u) => u.role },
          { label: 'Status', value: (u) => (u.disabled ? 'disabled' : 'active'), render: (u) => statusChip(u.disabled ? 'suspended' : 'approved') },
          { label: 'Action', value: () => '', render: (u) => <Menu label={`Actions for ${u.email}`} actions={[
            { label: 'Edit name', icon: <Pencil size={16} aria-hidden />, onClick: () => setEdit(u) },
            { label: 'Copy email', icon: <Copy size={16} aria-hidden />, onClick: async () => { await navigator.clipboard.writeText(u.email); toast.ok('Email copied'); } },
            ...(others(u) ? [
              { label: u.disabled ? 'Enable' : 'Disable', danger: !u.disabled, icon: u.disabled ? <Check size={16} aria-hidden /> : <Ban size={16} aria-hidden />, onClick: () => (u.disabled ? run(() => setDisabled(u, false), 'Enabled') : setAsk({ user: u, what: 'disable' as const })) },
              { label: 'Delete', danger: true, icon: <Trash2 size={16} aria-hidden />, onClick: () => setAsk({ user: u, what: 'delete' as const }) },
            ] : []),
          ]} /> },
        ]} />
      {open && <Modal title="Add user" onClose={() => setOpen(false)}>
        <Field label="Role"><select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="buyer">Buyer</option><option value="staff">Gate staff</option><option value="admin">Platform admin</option></select></Field>
        {f.role === 'staff' && <Field label="Organiser"><select value={f.organiserId} onChange={(e) => setF({ ...f, organiserId: e.target.value })}><option value="">Choose an organiser</option>{data.orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></Field>}
        <Field label="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <Field label="Email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <Field label="Temporary password (8+ characters)" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        <Button disabled={!f.name || !f.email || f.password.length < 8 || (f.role === 'staff' && !f.organiserId)} onClick={() => run(() => api('/api/admin', { kind: 'user', ...f }), 'Account created')}>Create account</Button>
      </Modal>}
      {edit && <Modal title="Edit name" onClose={() => setEdit(undefined)}>
        <Field label="Name" value={edit.full_name} onChange={(e) => setEdit({ ...edit, full_name: e.target.value })} />
        <Button disabled={!edit.full_name.trim()} onClick={() => run(() => api('/api/admin', { userId: edit.id, name: edit.full_name }, 'PATCH'), 'Saved')}>Save</Button>
      </Modal>}
      {ask && <Modal title={`${ask.what === 'disable' ? 'Disable' : 'Delete'} ${ask.user.full_name || ask.user.email}?`} onClose={() => setAsk(undefined)}>
        <span>{ask.what === 'disable' ? 'This account can no longer use the system until it is enabled again.' : 'Only an account with no bookings or scans can be deleted. This cannot be undone.'}</span>
        <HoldButton onConfirm={() => (ask.what === 'disable' ? run(() => setDisabled(ask.user, true), 'Disabled') : run(() => remove(ask.user), 'Deleted'))}>{`Hold to ${ask.what}`}</HoldButton>
      </Modal>}
    </>
  );
}

export default function Page() {
  return <Dashboard role="admin" title="Users">{(p) => <Body me={p} />}</Dashboard>;
}
