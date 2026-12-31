'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { when } from '@/lib/format';
import { Alert, Dashboard, Loading, must, statusChip, useData } from '@/lib/ui';

type Row = { id: string; title: string; status: string; starts_at: string; city: string; organisers: { name: string } };

function Body() {
  const [q, setQ] = useState('');
  const { data, error } = useData(() => must<Row[]>(supabase.from('events').select('id, title, status, starts_at, city, organisers(name)').order('starts_at')));
  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Loading />;
  const rows = data.filter((e) => `${e.title} ${e.organisers?.name} ${e.city}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <label className="field" style={{ flex: 'none', maxWidth: 360 }}>Search<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Event, organiser or city" /></label>
      <div className="glass table-wrap"><table>
        <thead><tr><th>Event</th><th>Organiser</th><th>City</th><th>Date</th><th>Status</th></tr></thead>
        <tbody>{rows.map((e) => <tr key={e.id}><th>{e.title}</th><td>{e.organisers?.name}</td><td>{e.city}</td><td>{when(e.starts_at)}</td><td>{statusChip(e.status)}</td></tr>)}</tbody>
      </table></div>
    </>
  );
}

export default function Page() {
  return <Dashboard role="admin" title="Platform events">{() => <Body />}</Dashboard>;
}
