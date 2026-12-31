'use client';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { money } from '@/lib/format';
import { loadSales, NetChart, totals } from '@/lib/sales';
import { Alert, Card, Dashboard, Loading, Stat, useData } from '@/lib/ui';

function Body() {
  const { data, error } = useData(async () => {
    const count = async (table: string) => { const r = await supabase.from(table).select('*', { count: 'exact', head: true }); if (r.error) throw r.error; return r.count ?? 0; };
    return { organisers: await count('organisers'), users: await count('profiles'), sales: await loadSales() };
  });
  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Loading />;
  const t = totals(data.sales);
  return (
    <>
      <div className="stats">
        <Stat label="Organisers" value={data.organisers} /><Stat label="Users" value={data.users} />
        <Stat label="Events" value={data.sales.length} note={`${data.sales.filter((s) => s.status === 'live').length} live`} />
        <Stat label="Net platform sales" value={money(t.net)} note={`${t.sold} tickets`} />
      </div>
      <Card><div className="row between"><h2>Net sales by event</h2><Link href="/admin/analytics">Analytics</Link></div><NetChart rows={data.sales} /></Card>
    </>
  );
}

export default function Page() {
  return <Dashboard role="admin" title="Platform dashboard">{() => <Body />}</Dashboard>;
}
