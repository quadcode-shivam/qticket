'use client';
import { supabase } from './supabase';
import { money } from './format';
import { must } from './ui';

export type Sale = { event_id: string; organiser_id: string; title: string; status: string; starts_at: string; capacity: number; sold: number; checked_in: number; gross_paise: number; refunded_paise: number; pending_refund_paise: number; net_paise: number };
export const loadSales = () => must<Sale[]>(supabase.rpc('event_sales'));

export const totals = (rows: Sale[]) => rows.reduce((t, r) => ({
  sold: t.sold + Number(r.sold), in: t.in + Number(r.checked_in), gross: t.gross + Number(r.gross_paise),
  refunded: t.refunded + Number(r.refunded_paise), pending: t.pending + Number(r.pending_refund_paise), net: t.net + Number(r.net_paise),
}), { sold: 0, in: 0, gross: 0, refunded: 0, pending: 0, net: 0 });

export function SalesTable({ rows }: { rows: Sale[] }) {
  return (
    <div className="glass table-wrap"><table>
      <thead><tr><th>Event</th><th>Sold</th><th>Checked in</th><th>Gross</th><th>Refunded</th><th>Refund pending</th><th>Net</th></tr></thead>
      <tbody>{rows.map((r) => (
        <tr key={r.event_id}><th>{r.title}</th><td>{r.sold} / {r.capacity}</td><td>{r.checked_in}</td><td>{money(Number(r.gross_paise))}</td><td>{money(Number(r.refunded_paise))}</td><td>{money(Number(r.pending_refund_paise))}</td><td><strong>{money(Number(r.net_paise))}</strong></td></tr>
      ))}</tbody>
    </table></div>
  );
}

/** Simple bar chart: one bar per event, net sales. */
export function NetChart({ rows }: { rows: Sale[] }) {
  const max = Math.max(1, ...rows.map((r) => Number(r.net_paise)));
  return (
    <div className="col">
      {rows.map((r) => (
        <div key={r.event_id}>
          <div className="kv"><span>{r.title}</span><strong>{money(Number(r.net_paise))}</strong></div>
          <div className="bar"><div style={{ width: `${(Number(r.net_paise) / max) * 100}%` }} /></div>
        </div>
      ))}
    </div>
  );
}

export function downloadCsv(rows: Sale[]) {
  // a title starting with = + - @ could run as a spreadsheet formula, so prefix it
  const safe = (v: unknown) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const lines = [['Event', 'Status', 'Sold', 'Capacity', 'Checked in', 'Gross INR', 'Refunded INR', 'Pending refund INR', 'Net INR'],
    ...rows.map((r) => [r.title, r.status, r.sold, r.capacity, r.checked_in, r.gross_paise / 100, r.refunded_paise / 100, r.pending_refund_paise / 100, r.net_paise / 100])];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([lines.map((l) => l.map(safe).join(',')).join('\n')], { type: 'text/csv' }));
  a.download = 'sales-report.csv';
  a.click();
}
