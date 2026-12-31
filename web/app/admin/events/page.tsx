'use client';
import { Ban, Eye, Pencil, Plus, Rocket, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, supabase } from '@/lib/supabase';
import { when } from '@/lib/format';
import { ImportButton } from '@/lib/import';
import { eventColumns, eventExample, eventJobs } from '@/lib/jobs';
import { DataTable } from '@/lib/table';
import { HoldButton, Menu } from '@/lib/motion';
import { Alert, Button, Dashboard, Field, Loading, Modal, must, statusChip, useData, useToast } from '@/lib/ui';

type Row = { id: string; title: string; status: string; starts_at: string; venue: string; city: string; category: string; organisers: { name: string } };
const categories = ['Music', 'Sports', 'Theatre', 'Comedy', 'Conference'];
const publish = (e: Row) => must(supabase.rpc('publish_event', { p_event: e.id }));
const remove = (e: Row) => must(supabase.rpc('delete_event', { p_event: e.id }));
/** "2027-02-14T19:30" in Indian time, for the date input. */
const local = (iso: string) => new Date(new Date(iso).getTime() + 5.5 * 3600_000).toISOString().slice(0, 16);

function Body() {
  const toast = useToast();
  const router = useRouter();
  const blank = { organiser_id: '', title: '', category: 'Music', venue: '', city: '', starts_at: '', tier: 'General', price: '500', rows: '5', seats: '10' };
  const [f, setF] = useState(blank);
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<Row>();
  const [ask, setAsk] = useState<{ event: Row; what: 'cancel' | 'delete' }>();
  const { data, error, reload } = useData(async () => ({
    events: await must<Row[]>(supabase.from('events').select('id, title, status, starts_at, venue, city, category, organisers(name)').order('starts_at')),
    orgs: await must<{ id: string; name: string }[]>(supabase.from('organisers').select('id, name').eq('status', 'approved').order('name')),
  }));
  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Loading />;

  async function run(work: () => Promise<unknown>, message: string) {
    try { await work(); toast.ok(message); setAsk(undefined); setEdit(undefined); setOpen(false); await reload(); } catch (e) { toast.fail(e); }
  }
  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <>
      <div className="row end">
        <ImportButton what="events" columns={['organiser', ...eventColumns]} example={eventExample.map((r) => [data.orgs[0]?.name ?? 'Organiser name', ...r])}
          plan={(rows) => eventJobs(rows, data.orgs)} onDone={reload} />
        <button className="btn" onClick={() => { setF(blank); setOpen(true); }}><Plus size={16} aria-hidden /> Add event</button>
      </div>
      <DataTable rows={data.events} rowKey={(e) => e.id} filename="platform-events" placeholder="Search event, organiser or city" onBulkDone={reload}
        filters={[{ label: 'Status', options: ['live', 'draft', 'cancelled'], match: (e, v) => e.status === v }]}
        bulk={[
          { label: 'Publish', icon: <Rocket size={16} aria-hidden />, when: (e) => e.status === 'draft', run: publish },
          { label: 'Delete', icon: <Trash2 size={16} aria-hidden />, danger: true, run: remove },
        ]}
        columns={[
          { label: 'Event', value: (e) => e.title },
          { label: 'Organiser', value: (e) => e.organisers?.name ?? '' },
          { label: 'City', value: (e) => e.city },
          { label: 'Date', value: (e) => e.starts_at, render: (e) => when(e.starts_at) },
          { label: 'Status', value: (e) => e.status, render: (e) => statusChip(e.status) },
          { label: 'Action', value: () => '', render: (e) => <Menu label={`Actions for ${e.title}`} actions={[
            ...(e.status === 'live' ? [{ label: 'View public page', icon: <Eye size={16} aria-hidden />, onClick: () => router.push(`/events/${e.id}`) }] : []),
            ...(e.status === 'draft' ? [{ label: 'Publish', icon: <Rocket size={16} aria-hidden />, onClick: () => run(() => publish(e), 'Event is live') }] : []),
            ...(e.status !== 'cancelled' ? [
              { label: 'Edit', icon: <Pencil size={16} aria-hidden />, onClick: () => setEdit({ ...e, starts_at: local(e.starts_at) }) },
              { label: 'Cancel and refund', danger: true, icon: <Ban size={16} aria-hidden />, onClick: () => setAsk({ event: e, what: 'cancel' as const }) },
            ] : []),
            { label: 'Delete', danger: true, icon: <Trash2 size={16} aria-hidden />, onClick: () => setAsk({ event: e, what: 'delete' as const }) },
          ]} /> },
        ]} />
      {open && <Modal title="Add event" onClose={() => setOpen(false)}>
        <Field label="Organiser"><select value={f.organiser_id} onChange={set('organiser_id')}><option value="">Choose an organiser</option>{data.orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></Field>
        <Field label="Title" value={f.title} onChange={set('title')} />
        <Field label="Category"><select value={f.category} onChange={set('category')}>{categories.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Venue" value={f.venue} onChange={set('venue')} />
        <Field label="City" value={f.city} onChange={set('city')} />
        <Field label="Date and time (India)" type="datetime-local" value={f.starts_at} onChange={set('starts_at')} />
        <div className="row"><Field label="Tier" value={f.tier} onChange={set('tier')} /><Field label="Price ₹" type="number" min={1} value={f.price} onChange={set('price')} /></div>
        <div className="row"><Field label="Rows (1-26)" type="number" min={1} max={26} value={f.rows} onChange={set('rows')} /><Field label="Seats per row (1-40)" type="number" min={1} max={40} value={f.seats} onChange={set('seats')} /></div>
        <Button disabled={!f.organiser_id || f.title.length < 3 || !f.venue || !f.starts_at} onClick={() => run(() => must(supabase.rpc('create_event', { p: {
          organiser_id: f.organiser_id, title: f.title, category: f.category, venue: f.venue, city: f.city, starts_at: new Date(`${f.starts_at}+05:30`).toISOString(),
          tiers: [{ name: f.tier, price_paise: Math.round(Number(f.price) * 100), row_count: Number(f.rows), seats_per_row: Number(f.seats) }] } })), 'Draft created. Publish it from the list.')}>Create draft</Button>
      </Modal>}
      {edit && <Modal title="Edit event" onClose={() => setEdit(undefined)}>
        {(['title', 'venue', 'city'] as const).map((k) => <Field key={k} label={k[0].toUpperCase() + k.slice(1)} value={edit[k]} onChange={(x) => setEdit({ ...edit, [k]: x.target.value })} />)}
        <Field label="Category"><select value={edit.category} onChange={(x) => setEdit({ ...edit, category: x.target.value })}>{categories.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Date and time (India)" type="datetime-local" value={edit.starts_at} onChange={(x) => setEdit({ ...edit, starts_at: x.target.value })} />
        <Button disabled={edit.title.length < 3 || !edit.venue || !edit.starts_at} onClick={() => run(() => must(supabase.rpc('admin_update_event', { p_event: edit.id, p: {
          title: edit.title, venue: edit.venue, city: edit.city, category: edit.category, starts_at: new Date(`${edit.starts_at}+05:30`).toISOString() } })), 'Saved')}>Save changes</Button>
      </Modal>}
      {ask && <Modal title={`${ask.what === 'cancel' ? 'Cancel' : 'Delete'} ${ask.event.title}?`} onClose={() => setAsk(undefined)}>
        <span>{ask.what === 'cancel' ? 'Every ticket stops working and every buyer is refunded in full. This cannot be undone.' : 'Only an event that nobody has tried to buy can be deleted.'}</span>
        <HoldButton onConfirm={() => (ask.what === 'cancel' ? run(() => api('/api/events/cancel', { eventId: ask.event.id }), 'Cancelled, refunds started') : run(() => remove(ask.event), 'Deleted'))}>{`Hold to ${ask.what} event`}</HoldButton>
      </Modal>}
    </>
  );
}

export default function Page() {
  return <Dashboard role="admin" title="Platform events">{() => <Body />}</Dashboard>;
}
