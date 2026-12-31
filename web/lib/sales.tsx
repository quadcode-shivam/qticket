'use client';
import { supabase } from './supabase';
import { Printer } from 'lucide-react';
import { useState } from 'react';
import { money } from './format';
import { Columns, Donut, Funnel, Progress, Rings, Trend } from './charts';
import { Segmented } from './motion';
import { DataTable, type Column } from './table';
import { Card, must, Stat, statusChip, useData } from './ui';

export type Sale = { event_id: string; organiser_id: string; title: string; status: string; starts_at: string; capacity: number; sold: number; checked_in: number; gross_paise: number; refunded_paise: number; pending_refund_paise: number; net_paise: number };
export const loadSales = () => must<Sale[]>(supabase.rpc('event_sales'));

export const totals = (rows: Sale[]) => rows.reduce((t, r) => ({
  sold: t.sold + Number(r.sold), in: t.in + Number(r.checked_in), gross: t.gross + Number(r.gross_paise),
  refunded: t.refunded + Number(r.refunded_paise), pending: t.pending + Number(r.pending_refund_paise), net: t.net + Number(r.net_paise),
}), { sold: 0, in: 0, gross: 0, refunded: 0, pending: 0, net: 0 });

export function SalesTable({ rows }: { rows: Sale[] }) {
  const inr = (n: number) => Number(n) / 100;
  const cash = (label: string, key: 'gross_paise' | 'refunded_paise' | 'pending_refund_paise' | 'net_paise'): Column<Sale> =>
    ({ label: `${label} (INR)`, value: (r) => inr(r[key]), render: (r) => money(Number(r[key])) });
  return (
    <DataTable rows={rows} rowKey={(r) => r.event_id} filename="sales-report" placeholder="Search events"
      filters={[{ label: 'Status', options: ['live', 'draft', 'cancelled'], match: (r, v) => r.status === v }]}
      columns={[
        { label: 'Event', value: (r) => r.title },
        { label: 'Date', value: (r) => r.starts_at.slice(0, 10) },
        { label: 'Status', value: (r) => r.status, render: (r) => statusChip(r.status) },
        { label: 'Sold', value: (r) => Number(r.sold), render: (r) => `${r.sold} / ${r.capacity}` },
        { label: 'Capacity', value: (r) => Number(r.capacity), csvOnly: true },
        { label: 'Checked in', value: (r) => Number(r.checked_in) },
        cash('Gross', 'gross_paise'), cash('Refunded', 'refunded_paise'), cash('Refund pending', 'pending_refund_paise'), cash('Net', 'net_paise'),
      ]} />
  );
}

/** Money received per day and tickets by category, for the events in `rows`. */
function Activity({ rows }: { rows: Sale[] }) {
  const [days, setDays] = useState<'7' | '14' | '30'>('14');
  const { data } = useData(async () => ({
    orders: await must<{ event_id: string; amount_paise: number; paid_at: string }[]>(
      supabase.from('orders').select('event_id, amount_paise, paid_at').not('paid_at', 'is', null).gte('paid_at', new Date(Date.now() - 30 * 864e5).toISOString()).order('paid_at', { ascending: false })),
    events: await must<{ id: string; category: string }[]>(supabase.from('events').select('id, category')),
  }));
  const mine = new Set(rows.map((r) => r.event_id));
  const date = (d: Date) => d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' });
  const paid = (data?.orders ?? []).filter((o) => mine.has(o.event_id));
  const trend = Array.from({ length: Number(days) }, (_, i) => {
    const label = date(new Date(Date.now() - (Number(days) - 1 - i) * 864e5));
    return { day: label, rupees: paid.filter((o) => date(new Date(o.paid_at)) === label).reduce((n, o) => n + o.amount_paise, 0) / 100 };
  });
  const byCategory = new Map<string, number>();
  for (const r of rows) {
    const category = data?.events.find((e) => e.id === r.event_id)?.category;
    if (category) byCategory.set(category, (byCategory.get(category) ?? 0) + Number(r.sold));
  }
  return (
    <>
      <Card className="wide">
        <div className="row between"><h2>Money received per day</h2><Segmented label="Period" value={days} onChange={setDays} options={[['7', '7 days'], ['14', '14 days'], ['30', '30 days']]} /></div>
        <Trend data={trend} />
      </Card>
      <Card><h2>Tickets by category</h2><Rings data={[...byCategory].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value)} /></Card>
    </>
  );
}

/** The chart block used by dashboards and reports. Every number comes from the rows given. */
export function Insights({ rows }: { rows: Sale[] }) {
  const t = totals(rows);
  const capacity = rows.reduce((n, r) => n + Number(r.capacity), 0);
  const best = [...rows].sort((a, b) => Number(b.sold) - Number(a.sold) || a.title.localeCompare(b.title)).slice(0, 6);
  const short = (s: string) => (s.length > 14 ? `${s.slice(0, 13)}…` : s);
  return (
    <div className="charts">
      <Activity rows={rows} />
      <Card><h2>Money</h2><Donut format={money} data={[{ label: 'Net', value: t.net - t.pending > 0 ? t.net - t.pending : 0 }, { label: 'Refund pending', value: t.pending }, { label: 'Refunded', value: t.refunded }]} /></Card>
      <Card><h2>Events by status</h2><Donut data={['live', 'draft', 'cancelled'].map((s) => ({ label: s, value: rows.filter((r) => r.status === s).length })).filter((d) => d.value)} /></Card>
      <Card><h2>Seats to gate</h2><Funnel steps={[{ label: 'Seats', value: capacity }, { label: 'Sold', value: t.sold }, { label: 'Checked in', value: t.in }]} /></Card>
      <Card className="wide"><h2>How full are events</h2><Progress data={best.map((r) => ({ label: r.title, done: Number(r.sold), total: Number(r.capacity) }))} /></Card>
      <Card className="wide"><h2>Net sales, top events</h2><Columns format={money} data={[...rows].sort((a, b) => Number(b.net_paise) - Number(a.net_paise)).slice(0, 8).map((r) => ({ label: short(r.title), value: Number(r.net_paise) }))} /></Card>
    </div>
  );
}

/** Filters by event date, then charts, table and print all use the same rows. */
export function Report({ rows }: { rows: Sale[] }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const shown = rows.filter((r) => (!from || r.starts_at.slice(0, 10) >= from) && (!to || r.starts_at.slice(0, 10) <= to));
  const t = totals(shown);
  return (
    <>
      <div className="row end noprint">
        <label className="field" style={{ flex: 'none' }}>Events from<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="field" style={{ flex: 'none' }}>to<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        {(from || to) && <button className="btn g" onClick={() => { setFrom(''); setTo(''); }}>Clear dates</button>}
        <button className="btn s" onClick={() => window.print()}><Printer size={16} aria-hidden /> Print / Save PDF</button>
      </div>
      <div className="stats">
        <Stat label="Gross" value={money(t.gross)} note={`${shown.length} events`} /><Stat label="Refunded" value={money(t.refunded)} />
        <Stat label="Refund pending" value={money(t.pending)} /><Stat label="Net = gross − refunded" value={money(t.net)} note={`${t.sold} tickets, ${t.in} checked in`} />
      </div>
      <Insights rows={shown} />
      <SalesTable rows={shown} />
    </>
  );
}
