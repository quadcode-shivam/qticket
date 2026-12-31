'use client';
import { api, supabase } from '@/lib/supabase';
import { money, ref } from '@/lib/format';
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
      <div className="glass table-wrap"><table>
        <thead><tr><th>Booking</th><th>Buyer</th><th>Event</th><th>Amount</th><th>Reason</th><th>Status</th></tr></thead>
        <tbody>{data.map((r) => (
          <tr key={r.id}><th>{ref(r.order_id)}</th><td>{r.orders.profiles?.full_name || r.orders.profiles?.email}</td><td>{r.orders.events.title}</td><td>{money(r.amount_paise)}</td>
            <td>{r.reason.replace(/_/g, ' ')}</td><td>{statusChip(r.status)}{r.error && <div className="bad">{r.error} (tries: {r.attempts})</div>}</td></tr>
        ))}</tbody>
      </table></div>
      {toast.node}
    </>
  );
}

export default function Page() {
  return <Dashboard role="organiser" title="Refunds">{() => <Body />}</Dashboard>;
}
