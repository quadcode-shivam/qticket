'use client';
import { loadSales, Report } from '@/lib/sales';
import { Alert, Dashboard, Loading, State, useData } from '@/lib/ui';

function Body() {
  const { data, error } = useData(loadSales);
  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Loading />;
  if (!data.length) return <State art="chart" title="No sales to report yet" />;
  return <Report rows={data} />;
}

export default function Page() {
  return <Dashboard role="organiser" title="Sales reports">{() => <Body />}</Dashboard>;
}
