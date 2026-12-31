'use client';
import { loadSales, Report } from '@/lib/sales';
import { Alert, Dashboard, Loading, useData } from '@/lib/ui';

function Body() {
  const { data, error } = useData(loadSales);
  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Loading />;
  return <Report rows={data} />;
}

export default function Page() {
  return <Dashboard role="admin" title="Sales analytics">{() => <Body />}</Dashboard>;
}
