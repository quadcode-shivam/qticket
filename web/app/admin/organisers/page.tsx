'use client';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { api, supabase } from '@/lib/supabase';
import { when } from '@/lib/format';
import { Alert, Button, Dashboard, Field, Loading, Modal, must, statusChip, useData, useToast } from '@/lib/ui';

type Org = { id: string; name: string; status: string; created_at: string };

function Body() {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [suspend, setSuspend] = useState<Org>();
  const empty = { orgName: '', name: '', email: '', password: '' };
  const [f, setF] = useState(empty);
  const { data, error, reload } = useData(() => must<Org[]>(supabase.from('organisers').select('*').order('created_at')));
  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Loading />;
  async function setStatus(o: Org, status: string) {
    const { error } = await supabase.rpc('admin_set_organiser', { p_org: o.id, p_status: status });
    error ? toast.fail(error) : toast.ok(`${o.name}: ${status}`);
    setSuspend(undefined);
    await reload();
  }
  return (
    <>
      <div className="row end"><button className="btn" onClick={() => { setF(empty); setOpen(true); }}><Plus size={16} aria-hidden /> Add organiser</button></div>
      <div className="glass table-wrap"><table>
        <thead><tr><th>Organiser</th><th>Joined</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>{data.map((o) => (
          <tr key={o.id}><th>{o.name}</th><td>{when(o.created_at)}</td><td>{statusChip(o.status)}</td>
            <td>{o.status === 'approved'
              ? <button className="btn d" onClick={() => setSuspend(o)}>Suspend</button>
              : <Button className="s" onClick={() => setStatus(o, 'approved')}>Approve</Button>}</td></tr>
        ))}</tbody>
      </table></div>
      {open && <Modal title="Add organiser" onClose={() => setOpen(false)}>
        <Field label="Business name" value={f.orgName} onChange={(e) => setF({ ...f, orgName: e.target.value })} />
        <Field label="Owner name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <Field label="Owner email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <Field label="Temporary password (8+ characters)" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        <Button disabled={!f.orgName || !f.email || f.password.length < 8} onClick={async () => {
          try { await api('/api/admin', f); setOpen(false); toast.ok('Organiser created'); await reload(); } catch (e) { toast.fail(e); }
        }}>Create organiser</Button>
      </Modal>}
      {suspend && <Modal title={`Suspend ${suspend.name}?`} onClose={() => setSuspend(undefined)}>
        <span>They lose access to their dashboard and no new tickets can be bought for their events. Existing tickets stay valid.</span>
        <Button className="d" onClick={() => setStatus(suspend, 'suspended')}>Suspend organiser</Button>
      </Modal>}
      {toast.node}
    </>
  );
}

export default function Page() {
  return <Dashboard role="admin" title="Organisers">{() => <Body />}</Dashboard>;
}
