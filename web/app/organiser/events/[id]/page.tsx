'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, supabase } from '@/lib/supabase';
import { friendly, money, when } from '@/lib/format';
import { loadSales } from '@/lib/sales';
import { HoldButton } from '@/lib/motion';
import { Alert, Button, Card, Dashboard, Field, Loading, Modal, must, Stat, State, statusChip, useData, useToast, type EventRow, type Profile } from '@/lib/ui';

function Body({ id, me }: { id: string; me: Profile }) {
  const toast = useToast();
  const [modal, setModal] = useState<'' | 'edit' | 'cancel'>('');
  const [word, setWord] = useState('');
  const [form, setForm] = useState({ title: '', description: '', venue: '', city: '' });
  const [published, setPublished] = useState(false);
  useEffect(() => setPublished(location.search.includes('published=1')), []);
  const { data, error, reload } = useData(async () => ({
    event: await must<EventRow>(supabase.from('events').select('*, tiers(*)').eq('id', id).eq('organiser_id', me.organiser_id!).single()),
    sale: (await loadSales()).find((s) => s.event_id === id)!,
    staff: await must<{ gate: string; profiles: { full_name: string; email: string } }[]>(supabase.from('staff_events').select('gate, profiles(full_name, email)').eq('event_id', id)),
  }), [id]);

  if (error) return <State art="shield" title="Event not found" text="It does not exist or belongs to another organiser."><Link className="btn" href="/organiser/events">My events</Link></State>;
  if (!data) return <Loading />;
  const { event: e, sale, staff } = data;

  async function cancel() {
    try {
      const { refunds } = await api('/api/events/cancel', { eventId: id });
      setModal(''); toast.ok(`Event cancelled. ${refunds} refund(s) started.`); await reload();
    } catch (err) { toast.fail(err); }
  }

  return (
    <>
      <section className="hero" style={{ minHeight: 240 }}><img src={e.image_url} alt="" /><div>{statusChip(e.status)}<h1>{e.title}</h1><span>{when(e.starts_at)} · {e.venue}, {e.city}</span></div></section>
      {published && e.status === 'live' && <div className="glass card row up"><img src="/art/ticketok.png" alt="" width={56} /><strong>Your event is live. Buyers can book seats now.</strong></div>}
      {e.status === 'cancelled' && <div className="alert">This event is cancelled. Tickets are void. <Link href="/organiser/refunds">See refunds</Link></div>}
      <div className="stats">
        <Stat label="Seats sold" value={`${sale.sold} / ${sale.capacity}`} />
        <Stat label="Checked in" value={sale.checked_in} />
        <Stat label="Net sales" value={money(Number(sale.net_paise))} note={`${money(Number(sale.gross_paise))} gross`} />
        <Stat label="Refunded" value={money(Number(sale.refunded_paise))} note={`${money(Number(sale.pending_refund_paise))} pending`} />
      </div>
      <div className="row">
        {e.status === 'draft' && <Button onClick={async () => { const { error } = await supabase.rpc('publish_event', { p_event: id }); error ? toast.fail(error) : toast.ok('Event is live'); await reload(); }}>Publish event</Button>}
        {e.status === 'live' && <Link className="btn s" href={`/events/${id}`}>View public page</Link>}
        <Link className="btn s" href={`/organiser/events/${id}/seats`}>Seats and pricing</Link>
        {e.status !== 'cancelled' && <button className="btn s" onClick={() => { setForm({ title: e.title, description: e.description, venue: e.venue, city: e.city }); setModal('edit'); }}>Edit details</button>}
        {e.status !== 'cancelled' && <button className="btn d" onClick={() => { setWord(''); setModal('cancel'); }}>Cancel event</button>}
      </div>
      <Card>
        <div className="row between"><h2>Gate staff</h2><Link href="/organiser/staff">Manage staff</Link></div>
        {staff.map((s, i) => <div className="kv" key={i}><span>{s.profiles.full_name} · {s.profiles.email}</span><span>{s.gate}</span></div>)}
        {!staff.length && <span className="muted">Nobody assigned yet.</span>}
      </Card>
      {modal === 'edit' && <Modal title="Edit event" onClose={() => setModal('')}>
        {(['title', 'venue', 'city'] as const).map((k) => <Field key={k} label={k[0].toUpperCase() + k.slice(1)} value={form[k]} onChange={(ev) => setForm({ ...form, [k]: ev.target.value })} />)}
        <Field label="Description"><textarea rows={4} value={form.description} onChange={(ev) => setForm({ ...form, description: ev.target.value })} /></Field>
        <Button onClick={async () => {
          const { error } = await supabase.from('events').update(form).eq('id', id);
          if (error) return toast.fail(error);
          setModal(''); toast.ok('Changes saved'); await reload();
        }}>Save changes</Button>
      </Modal>}
      {modal === 'cancel' && <Modal title="Cancel this event?" onClose={() => setModal('')}>
        <img className="art" src="/art/coins.png" alt="" width={120} />
        <span>{sale.sold} ticket(s) will stop working and every buyer is refunded in full. This cannot be undone.</span>
        <Field label="Type CANCEL to confirm" value={word} onChange={(ev) => setWord(ev.target.value)} />
        <Alert>{word && !'CANCEL'.startsWith(word) ? friendly({ message: 'Type CANCEL in capital letters.' }) : ''}</Alert>
        <HoldButton disabled={word !== 'CANCEL'} onConfirm={cancel}>Hold to cancel and refund everyone</HoldButton>
      </Modal>}
      {toast.node}
    </>
  );
}

export default function Page() {
  const { id } = useParams<{ id: string }>();
  return <Dashboard role="organiser" title="Event details">{(p) => <Body id={id} me={p} />}</Dashboard>;
}
