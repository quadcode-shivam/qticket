'use client';
import { api, supabase } from '@/lib/supabase';
import { money, ref } from '@/lib/format';
import { DataTable } from '@/lib/table';
import { Alert, Button, Dashboard, Loading, must, Stat, State, statusChip, useData, useToast } from '@/lib/ui';

type Refund = { id: string; status: string; amount_paise: number; reason: string; error: string | null; attempts: number; order_id: string; orders: { events: { title: string }; profiles: { full_name: string; email: string } } };

function Body() {
  const toast = useToast();
  const { data, error, reload } = useData(() => must<Refund[]>(supabase.from('refunds')
    .select('id, status, amount_paise, reason, error, attempts, order_id, orders(events(title), profiles(full_name, email))').order('created_at', { ascending: false })));
  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Loading />;
  if (!data.length) return <State art="coins" title="No refunds" text="Refunds appear when you cancel an event." />;
  const sum = (f: (s: string) => boolean) => data.filter((r) => f(r.status)).reduce((n, r) => n + r.amount_paise, 0);
  return (
    <>
      <div className="stats"><Stat label="Refunds" value={data.length} /><Stat label="Returned" value={money(sum((s) => s === 'succeeded'))} /><Stat label="Still pending" value={money(sum((s) => s !== 'succeeded'))} /></div>
      <div className="row end">
        <Button className="s" onClick={reload}>Refresh</Button>
        <Button onClick={async () => { try { const r = await api('/api/refunds/process'); toast.ok(`${r.processed} refund(s) sent to Razorpay`); } catch (e) { toast.fail(e); } await reload(); }}>Retry pending refunds</Button>
      </div>
      <DataTable rows={data} rowKey={(r) => r.id} filename="refunds" placeholder="Search booking, buyer or event"
        filters={[{ label: 'Status', options: ['pending', 'processing', 'succeeded', 'failed'], match: (r, v) => r.status === v }]}
        columns={[
          { label: 'Booking', value: (r) => ref(r.order_id) },
          { label: 'Buyer', value: (r) => r.orders.profiles?.full_name || r.orders.profiles?.email },
          { label: 'Event', value: (r) => r.orders.events.title },
          { label: 'Amount (INR)', value: (r) => r.amount_paise / 100, render: (r) => money(r.amount_paise) },
          { label: 'Reason', value: (r) => r.reason.replace(/_/g, ' ') },
          { label: 'Status', value: (r) => r.status, render: (r) => <>{statusChip(r.status)}{r.error && <div className="bad">{r.error} (tries: {r.attempts})</div>}</> },
        ]} />
      {toast.node}
    </>
  );
}

export default function Page() {
  return <Dashboard role="organiser" title="Refunds">{() => <Body />}</Dashboard>;
}
