'use client';
import { Ban, Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { api, supabase } from '@/lib/supabase';
import { when } from '@/lib/format';
import { ImportButton } from '@/lib/import';
import { postJobs } from '@/lib/jobs';
import { DataTable } from '@/lib/table';
import { HoldButton, Menu } from '@/lib/motion';
import { Alert, Button, Dashboard, Field, Loading, Modal, must, statusChip, useData, useToast } from '@/lib/ui';

type Org = { id: string; name: string; status: string; created_at: string };
const setStatus = (o: Org, status: string) => must(supabase.rpc('admin_set_organiser', { p_org: o.id, p_status: status }));
const remove = (o: Org) => must(supabase.rpc('admin_delete_organiser', { p_org: o.id }));

function Body() {
  const toast = useToast();
  const empty = { orgName: '', name: '', email: '', password: '' };
  const [f, setF] = useState(empty);
  const [open, setOpen] = useState(false);
  const [ask, setAsk] = useState<{ org: Org; what: 'suspend' | 'delete' }>();
  const [rename, setRename] = useState<Org>();
  const { data, error, reload } = useData(() => must<Org[]>(supabase.from('organisers').select('*').order('created_at')));
  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Loading />;

  async function run(work: () => Promise<unknown>, message: string) {
    try { await work(); toast.ok(message); setAsk(undefined); setRename(undefined); setOpen(false); await reload(); } catch (e) { toast.fail(e); }
  }
  return (
    <>
      <div className="row end">
        <ImportButton what="organisers" columns={['business', 'owner_name', 'email', 'password']} example={[['Sunburn Events', 'Asha Rao', 'asha@example.com', 'ChangeMe@123']]}
          plan={(rows) => postJobs(rows, '/api/admin', (r) => ({ orgName: r.business, name: r.owner_name, email: r.email, password: r.password }))} onDone={reload} />
        <button className="btn" onClick={() => { setF(empty); setOpen(true); }}><Plus size={16} aria-hidden /> Add organiser</button>
      </div>
      <DataTable rows={data} rowKey={(o) => o.id} filename="organisers" placeholder="Search organisers" onBulkDone={reload}
        filters={[{ label: 'Status', options: ['approved', 'pending', 'suspended'], match: (o, v) => o.status === v }]}
        bulk={[
          { label: 'Approve', icon: <Check size={16} aria-hidden />, when: (o) => o.status !== 'approved', run: (o) => setStatus(o, 'approved') },
          { label: 'Suspend', icon: <Ban size={16} aria-hidden />, danger: true, when: (o) => o.status === 'approved', run: (o) => setStatus(o, 'suspended') },
          { label: 'Delete', icon: <Trash2 size={16} aria-hidden />, danger: true, run: remove },
        ]}
        columns={[
          { label: 'Organiser', value: (o) => o.name },
          { label: 'Joined', value: (o) => o.created_at, render: (o) => when(o.created_at) },
          { label: 'Status', value: (o) => o.status, render: (o) => statusChip(o.status) },
          { label: 'Action', value: () => '', render: (o) => <Menu label={`Actions for ${o.name}`} actions={[
            { label: 'Rename', icon: <Pencil size={16} aria-hidden />, onClick: () => setRename(o) },
            o.status === 'approved'
              ? { label: 'Suspend', danger: true, icon: <Ban size={16} aria-hidden />, onClick: () => setAsk({ org: o, what: 'suspend' }) }
              : { label: 'Approve', icon: <Check size={16} aria-hidden />, onClick: () => run(() => setStatus(o, 'approved'), `${o.name} approved`) },
            { label: 'Delete', danger: true, icon: <Trash2 size={16} aria-hidden />, onClick: () => setAsk({ org: o, what: 'delete' }) },
          ]} /> },
        ]} />
      {open && <Modal title="Add organiser" onClose={() => setOpen(false)}>
        <Field label="Business name" value={f.orgName} onChange={(e) => setF({ ...f, orgName: e.target.value })} />
        <Field label="Owner name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <Field label="Owner email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <Field label="Temporary password (8+ characters)" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        <Button disabled={!f.orgName || !f.email || f.password.length < 8} onClick={() => run(() => api('/api/admin', f), 'Organiser created')}>Create organiser</Button>
      </Modal>}
      {rename && <Modal title="Rename organiser" onClose={() => setRename(undefined)}>
        <Field label="Business name" value={rename.name} onChange={(e) => setRename({ ...rename, name: e.target.value })} />
        <Button disabled={rename.name.trim().length < 2} onClick={() => run(() => must(supabase.rpc('admin_rename_organiser', { p_org: rename.id, p_name: rename.name })), 'Saved')}>Save</Button>
      </Modal>}
      {ask && <Modal title={`${ask.what === 'suspend' ? 'Suspend' : 'Delete'} ${ask.org.name}?`} onClose={() => setAsk(undefined)}>
        <span>{ask.what === 'suspend' ? 'They lose access to their dashboard and no new tickets can be bought for their events. Existing tickets stay valid.'
          : 'Only an organiser with no events can be deleted. Their accounts are closed.'}</span>
        <HoldButton onConfirm={() => (ask.what === 'suspend' ? run(() => setStatus(ask.org, 'suspended'), 'Suspended') : run(() => remove(ask.org), 'Deleted'))}>{`Hold to ${ask.what} organiser`}</HoldButton>
      </Modal>}
    </>
  );
}

export default function Page() {
  return <Dashboard role="admin" title="Organisers">{() => <Body />}</Dashboard>;
}
