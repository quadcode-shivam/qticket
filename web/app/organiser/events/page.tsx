'use client';
import { Armchair, Eye, Link2, Plus, Rocket, Settings, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import Link from 'next/link';
import { money, when } from '@/lib/format';
import { loadSales } from '@/lib/sales';
import { ImportButton } from '@/lib/import';
import { eventColumns, eventExample, eventJobs } from '@/lib/jobs';
import { supabase } from '@/lib/supabase';
import { DataTable } from '@/lib/table';
import { HoldButton, Menu } from '@/lib/motion';
import { Alert, Dashboard, Loading, Modal, must, State, statusChip, useData, useToast, type EventRow, type Profile } from '@/lib/ui';

function Body({ me }: { me: Profile }) {
  const router = useRouter();
  const toast = useToast();
  const [gone, setGone] = useState<EventRow>();
  const { data, error, reload } = useData(async () => ({
    // RLS also shows other organisers' live events (public), so filter to mine
    events: await must<EventRow[]>(supabase.from('events').select('*, tiers(*)').eq('organiser_id', me.organiser_id!).order('starts_at')),
    sales: await loadSales(),
  }));
  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Loading />;
  const importer = <ImportButton what="events" columns={eventColumns} example={eventExample} plan={(rows) => eventJobs(rows)} onDone={reload} />;
  if (!data.events.length) return <State art="cal" title="No events yet" text="Create your first event, add seats and publish it."><Link className="btn" href="/organiser/events/new"><Plus size={16} aria-hidden /> Create event</Link>{importer}</State>;
  const publish = (e: EventRow) => must(supabase.rpc('publish_event', { p_event: e.id }));
  const remove = (e: EventRow) => must(supabase.rpc('delete_event', { p_event: e.id }));
  const sale = (e: EventRow) => data.sales.find((x) => x.event_id === e.id);
  return (
    <>
    <div className="row end">{importer}</div>
    <DataTable rows={data.events} rowKey={(e) => e.id} filename="my-events" placeholder="Search events" onBulkDone={reload}
      bulk={[
        { label: 'Publish', icon: <Rocket size={16} aria-hidden />, when: (e) => e.status === 'draft', run: publish },
        { label: 'Delete', icon: <Trash2 size={16} aria-hidden />, danger: true, run: remove },
      ]}
      filters={[{ label: 'Status', options: ['live', 'draft', 'cancelled'], match: (e, v) => e.status === v }]}
      columns={[
        { label: 'Event', value: (e) => e.title, render: (e) => <Link className="row" href={`/organiser/events/${e.id}`}><img className="thumb" src={e.image_url} alt="" />{e.title}</Link> },
        { label: 'Venue', value: (e) => e.venue },
        { label: 'Date', value: (e) => e.starts_at, render: (e) => when(e.starts_at) },
        { label: 'Status', value: (e) => e.status, render: (e) => statusChip(e.status) },
        { label: 'Sold', value: (e) => Number(sale(e)?.sold ?? 0), render: (e) => `${sale(e)?.sold ?? 0} / ${sale(e)?.capacity ?? 0}` },
        { label: 'Net (INR)', value: (e) => Number(sale(e)?.net_paise ?? 0) / 100, render: (e) => money(Number(sale(e)?.net_paise ?? 0)) },
        { label: 'Actions', value: () => '', render: (e) => <Menu label={`Actions for ${e.title}`} actions={[
          { label: 'Manage', icon: <Settings size={16} aria-hidden />, onClick: () => router.push(`/organiser/events/${e.id}`) },
          { label: 'Seats and pricing', icon: <Armchair size={16} aria-hidden />, onClick: () => router.push(`/organiser/events/${e.id}/seats`) },
          ...(e.status === 'live' ? [
            { label: 'View public page', icon: <Eye size={16} aria-hidden />, onClick: () => router.push(`/events/${e.id}`) },
            { label: 'Copy public link', icon: <Link2 size={16} aria-hidden />, onClick: async () => { await navigator.clipboard.writeText(`${location.origin}/events/${e.id}`); toast.ok('Link copied'); } },
          ] : []),
          { label: 'Delete', danger: true, icon: <Trash2 size={16} aria-hidden />, onClick: () => setGone(e) },
        ]} /> },
      ]} />
    {gone && <Modal title={`Delete ${gone.title}?`} onClose={() => setGone(undefined)}>
      <span>Only an event that nobody has tried to buy can be deleted. With bookings, cancel it instead.</span>
      <HoldButton onConfirm={async () => { try { await remove(gone); toast.ok('Deleted'); setGone(undefined); await reload(); } catch (x) { toast.fail(x); } }}>Hold to delete event</HoldButton>
    </Modal>}
    </>
  );
}

export default function Page() {
  return <Dashboard role="organiser" title="Events" actions={<Link className="btn" href="/organiser/events/new"><Plus size={16} aria-hidden /> Create event</Link>}>{(p) => <Body me={p} />}</Dashboard>;
}
