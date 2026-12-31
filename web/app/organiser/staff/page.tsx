'use client';
import { Ban, CalendarPlus, Check, Plus } from 'lucide-react';
import { useState } from 'react';
import { api, supabase } from '@/lib/supabase';
import { DataTable } from '@/lib/table';
import { ImportButton } from '@/lib/import';
import { postJobs } from '@/lib/jobs';
import { Menu } from '@/lib/motion';
import { Alert, Button, Field, Loading, Dashboard, Modal, must, State, statusChip, useData, useToast, type Profile } from '@/lib/ui';

type Assignment = { staff_id: string; event_id: string; gate: string; events: { title: string } };

function Body({ me }: { me: Profile }) {
  const toast = useToast();
  const empty = { name: '', email: '', password: '', eventId: '', gate: 'Main' };
  const [modal, setModal] = useState<'' | 'new' | Profile>('');
  const [f, setF] = useState(empty);
  const { data, error, reload } = useData(async () => ({
    staff: await must<Profile[]>(supabase.from('profiles').select('*').eq('role', 'staff').eq('organiser_id', me.organiser_id!).order('created_at')),
    events: await must<{ id: string; title: string }[]>(supabase.from('events').select('id, title').eq('organiser_id', me.organiser_id!).neq('status', 'cancelled').order('starts_at')),
    assigned: await must<Assignment[]>(supabase.from('staff_events').select('staff_id, event_id, gate, events!inner(title, organiser_id)').eq('events.organiser_id', me.organiser_id!)),
  }));
  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Loading />;

  async function run(method: string, body: unknown, message: string) {
    try { await api('/api/staff', body, method); setModal(''); toast.ok(message); await reload(); } catch (e) { toast.fail(e); }
  }
  const eventSelect = <Field label="Event"><select value={f.eventId} onChange={(e) => setF({ ...f, eventId: e.target.value })}><option value="">Choose an event</option>{data.events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}</select></Field>;
  const gate = <Field label="Gate" value={f.gate} onChange={(e) => setF({ ...f, gate: e.target.value })} />;

  return (
    <>
      <div className="row end">
        <ImportButton what="gate staff" columns={['name', 'email', 'password', 'gate']} example={[['Meena Shah', 'meena@example.com', 'ChangeMe@123', 'Main']]}
          plan={(rows) => postJobs(rows, '/api/staff', (r) => ({ name: r.name, email: r.email, password: r.password, gate: r.gate }))} onDone={reload} />
        <button className="btn" onClick={() => { setF(empty); setModal('new'); }}><Plus size={16} aria-hidden /> Add gate staff</button>
      </div>
      {!data.staff.length ? <State art="people" title="No gate staff yet" text="Add people who will scan tickets with the Android app." /> : (
        <DataTable rows={data.staff} rowKey={(s) => s.id} filename="gate-staff" placeholder="Search staff" onBulkDone={reload}
          bulk={[
            { label: 'Enable', icon: <Check size={16} aria-hidden />, when: (s) => s.disabled, run: (s) => api('/api/staff', { staffId: s.id, disabled: false }, 'PATCH') },
            { label: 'Disable', icon: <Ban size={16} aria-hidden />, danger: true, when: (s) => !s.disabled, run: (s) => api('/api/staff', { staffId: s.id, disabled: true }, 'PATCH') },
          ]}
          filters={[{ label: 'Status', options: ['active', 'disabled'], match: (s, v) => s.disabled === (v === 'disabled') }]}
          columns={[
            { label: 'Name', value: (s) => s.full_name },
            { label: 'Email', value: (s) => s.email },
            { label: 'Events', value: (s) => data.assigned.filter((a) => a.staff_id === s.id).map((a) => `${a.events.title} (${a.gate})`).join('; '),
              render: (s) => {
                const mine = data.assigned.filter((a) => a.staff_id === s.id);
                return <>{mine.slice(0, 3).map((a) => <div key={a.event_id}>{a.events.title} ({a.gate})</div>)}{mine.length > 3 && <span className="muted" title={mine.slice(3).map((a) => a.events.title).join(', ')}>+{mine.length - 3} more</span>}</>;
              } },
            { label: 'Status', value: (s) => (s.disabled ? 'disabled' : 'active'), render: (s) => statusChip(s.disabled ? 'suspended' : 'approved') },
            { label: 'Actions', value: () => '', render: (s) => <Menu label={`Actions for ${s.full_name}`} actions={[
              { label: 'Assign to event', icon: <CalendarPlus size={16} aria-hidden />, onClick: () => { setF(empty); setModal(s); } },
              { label: s.disabled ? 'Enable' : 'Disable', danger: !s.disabled, icon: s.disabled ? <Check size={16} aria-hidden /> : <Ban size={16} aria-hidden />,
                onClick: () => run('PATCH', { staffId: s.id, disabled: !s.disabled }, s.disabled ? 'Access restored' : 'Access removed') },
            ]} /> },
          ]} />
      )}
      {modal === 'new' && <Modal title="Add gate staff" onClose={() => setModal('')}>
        <Field label="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <Field label="Email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <Field label="Temporary password (8+ characters)" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        {eventSelect}{gate}
        <Button disabled={!f.name || !f.email || f.password.length < 8} onClick={() => run('POST', f, 'Staff account created')}>Create account</Button>
      </Modal>}
      {modal && modal !== 'new' && <Modal title={`Assign ${modal.full_name}`} onClose={() => setModal('')}>
        {eventSelect}{gate}
        <Button disabled={!f.eventId} onClick={() => run('PATCH', { staffId: modal.id, eventId: f.eventId, gate: f.gate }, 'Assigned')}>Assign to event</Button>
      </Modal>}
      {toast.node}
    </>
  );
}

export default function Page() {
  return <Dashboard role="organiser" title="Gate staff">{(p) => <Body me={p} />}</Dashboard>;
}
