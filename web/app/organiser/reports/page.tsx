'use client';
import { money } from '@/lib/format';
import { downloadCsv, loadSales, NetChart, SalesTable, totals } from '@/lib/sales';
import { Alert, Card, Dashboard, Loading, Stat, State, useData } from '@/lib/ui';

function Body() {
  const { data, error } = useData(loadSales);
  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Loading />;
  if (!data.length) return <State art="chart" title="No sales to report yet" />;
  const t = totals(data);
  return (
    <>
      <div className="row end"><button className="btn s" onClick={() => downloadCsv(data)}>Download CSV</button></div>
      <div className="stats"><Stat label="Gross" value={money(t.gross)} /><Stat label="Refunded" value={money(t.refunded)} /><Stat label="Refund pending" value={money(t.pending)} /><Stat label="Net = gross − refunded" value={money(t.net)} /></div>
      <Card><h2>Net sales by event</h2><NetChart rows={data} /></Card>
      <SalesTable rows={data} />
    </>
  );
}

export default function Page() {
  return <Dashboard role="organiser" title="Sales reports">{() => <Body />}</Dashboard>;
}
