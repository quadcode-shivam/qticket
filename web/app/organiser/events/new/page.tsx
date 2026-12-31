'use client';
import { Check, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { friendly, money } from '@/lib/format';
import { Alert, Button, Card, Dashboard, Field } from '@/lib/ui';

const photos = ['neon', 'synth', 'echo', 'jazz', 'under', 'cup'].map((p) => `/photos/${p}.jpg`);
const steps = ['Basic info', 'Media and venue', 'Ticket tiers', 'Review'];

function Wizard() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const [f, setF] = useState({ title: '', category: 'Music', description: '', venue: '', city: '', starts_at: '', image_url: photos[0] });
  const [tiers, setTiers] = useState([{ name: 'General', price: '499', row_count: '5', seats_per_row: '12' }]);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const setTier = (i: number, k: string, v: string) => setTiers(tiers.map((t, n) => (n === i ? { ...t, [k]: v } : t)));

  const capacity = tiers.reduce((n, t) => n + Number(t.row_count) * Number(t.seats_per_row), 0);
  const tiersOk = tiers.every((t) => t.name && Number(t.price) >= 1 && Number.isInteger(+t.row_count) && +t.row_count >= 1 && +t.row_count <= 26 && Number.isInteger(+t.seats_per_row) && +t.seats_per_row >= 1 && +t.seats_per_row <= 40);
  const ok = [f.title.trim().length >= 3, !!f.venue && !!f.city && new Date(f.starts_at) > new Date(), tiersOk, true][step];

  async function save(publish: boolean) {
    setError('');
    const { data: id, error } = await supabase.rpc('create_event', { p: {
      ...f, starts_at: new Date(f.starts_at).toISOString(),
      tiers: tiers.map((t) => ({ name: t.name, price_paise: Math.round(Number(t.price) * 100), row_count: Number(t.row_count), seats_per_row: Number(t.seats_per_row) })),
    } });
    if (error) return setError(friendly(error));
    if (publish) { const r = await supabase.rpc('publish_event', { p_event: id }); if (r.error) return setError(friendly(r.error)); }
    router.push(`/organiser/events/${id}${publish ? '?published=1' : ''}`);
  }

  return (
    <>
      <ol className="row" style={{ listStyle: 'none', padding: 0, margin: 0 }}>{steps.map((s, i) => <li key={s} className={`chip ${i === step ? 'bad' : i < step ? 'ok' : ''}`}>{i < step ? <Check size={13} aria-hidden /> : i + 1} {s}</li>)}</ol>
      <Alert>{error}</Alert>
      {step === 0 && <Card>
        <Field label="Event title" value={f.title} onChange={set('title')} maxLength={120} />
        <Field label="Category"><select value={f.category} onChange={set('category')}>{['Music', 'Sports', 'Theatre', 'Comedy', 'Conference'].map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Description"><textarea rows={4} value={f.description} onChange={set('description')} /></Field>
      </Card>}
      {step === 1 && <Card>
        <span className="muted">Cover image</span>
        <div className="row">{photos.map((p) => <button key={p} onClick={() => setF({ ...f, image_url: p })} aria-pressed={f.image_url === p} style={{ padding: 0, borderRadius: 14, background: 'none', border: f.image_url === p ? '3px solid #E50936' : '3px solid transparent', cursor: 'pointer' }}><img className="thumb" style={{ width: 150, height: 90, display: 'block' }} src={p} alt={`Cover ${p.split('/')[2]}`} /></button>)}</div>
        <div className="row"><Field label="Venue" value={f.venue} onChange={set('venue')} /><Field label="City" value={f.city} onChange={set('city')} /><Field label="Date and time (your local time)" type="datetime-local" value={f.starts_at} onChange={set('starts_at')} /></div>
      </Card>}
      {step === 2 && <>
        {tiers.map((t, i) => <div key={i} className="glass card row" style={{ alignItems: 'flex-end' }}>
          <Field label="Tier name" value={t.name} onChange={(e) => setTier(i, 'name', e.target.value)} />
          <Field label="Price (₹)" type="number" min={1} value={t.price} onChange={(e) => setTier(i, 'price', e.target.value)} />
          <Field label="Rows (1-26)" type="number" min={1} max={26} value={t.row_count} onChange={(e) => setTier(i, 'row_count', e.target.value)} />
          <Field label="Seats per row (1-40)" type="number" min={1} max={40} value={t.seats_per_row} onChange={(e) => setTier(i, 'seats_per_row', e.target.value)} />
          {tiers.length > 1 && <button className="btn d" onClick={() => setTiers(tiers.filter((_, n) => n !== i))}>Remove</button>}
        </div>)}
        <div className="row between">
          <button className="btn s" disabled={tiers.length >= 5} onClick={() => setTiers([...tiers, { name: '', price: '999', row_count: '3', seats_per_row: '10' }])}><Plus size={16} aria-hidden /> Add tier</button>
          <strong>{capacity} seats in total</strong>
        </div>
      </>}
      {step === 3 && <Card>
        <img src={f.image_url} alt="" style={{ width: '100%', height: 220, objectFit: 'cover', borderRadius: 14 }} />
        <h2>{f.title}</h2><span className="muted">{new Date(f.starts_at).toLocaleString()} · {f.venue}, {f.city} · {f.category}</span>
        {tiers.map((t, i) => <div className="kv" key={i}><span>{t.name} · {Number(t.row_count) * Number(t.seats_per_row)} seats</span><span>{money(Number(t.price) * 100)}</span></div>)}
      </Card>}
      <div className="row end">
        {step > 0 && <button className="btn s" onClick={() => setStep(step - 1)}>Back</button>}
        {step < 3 ? <button className="btn" disabled={!ok} onClick={() => setStep(step + 1)}>Continue</button>
          : <><Button className="s" onClick={() => save(false)}>Save as draft</Button><Button onClick={() => save(true)}>Publish event</Button></>}
      </div>
    </>
  );
}

export default function Page() {
  return <Dashboard role="organiser" title="Create event">{() => <Wizard />}</Dashboard>;
}
