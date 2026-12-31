'use client';
import { Steps } from '@/lib/event-ui';
import { confetti } from '@/vendor/beui/components/motion/confetti';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, supabase } from '@/lib/supabase';
import { friendly, money, ref, when } from '@/lib/format';
import { Alert, BuyerPage, Button, Card, Guard, Loading, must, Spinner, State, useData } from '@/lib/ui';

type Order = {
  id: string; status: 'pending' | 'paid' | 'released' | 'refund_pending' | 'refunded'; amount_paise: number; hold_expires_at: string; event_id: string;
  events: { title: string; venue: string; starts_at: string; image_url: string };
  order_items: { price_paise: number; seats: { row_label: string; seat_no: number } }[];
};

const loadRazorpay = () => new Promise<void>((resolve, reject) => {
  if ((window as any).Razorpay) return resolve();
  const s = document.createElement('script');
  s.src = 'https://checkout.razorpay.com/v1/checkout.js';
  s.onload = () => resolve();
  s.onerror = () => reject(new Error('Could not load the payment window. Check your internet.'));
  document.body.appendChild(s);
});

function Checkout({ id }: { id: string }) {
  const router = useRouter();
  const [now, setNow] = useState(Date.now());
  const [confirming, setConfirming] = useState(false); // buyer finished the payment window
  const [failed, setFailed] = useState('');
  const [error, setError] = useState('');
  const { data: order, error: loadError, reload } = useData(() => must<Order>(
    supabase.from('orders').select('*, events(title, venue, starts_at, image_url), order_items(price_paise, seats(row_label, seat_no))').eq('id', id).single()), [id]);

  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  // While waiting, ask our server every 3s. It checks Razorpay itself in case the webhook is late.
  const waiting = confirming && (order?.status === 'pending' || order?.status === 'released');
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(async () => { await api('/api/checkout/status', { orderId: id }).catch(() => {}); await reload(); }, 3000);
    return () => clearInterval(t);
  }, [waiting, id, reload]);

  const paid = order?.status === 'paid';
  useEffect(() => { if (paid) confetti({ count: 140, colors: ['#e50936', '#ff7a90', '#f59e0b', '#ffffff'] }); }, [paid]); // only after the server says paid

  if (loadError) return <State art="search" title="Booking not found"><Link className="btn" href="/events">Explore events</Link></State>;
  if (!order) return <Loading />;

  const left = Math.max(0, Math.floor((new Date(order.hold_expires_at).getTime() - now) / 1000));
  const seats = order.order_items.map((i) => `${i.seats.row_label}${i.seats.seat_no}`).join(', ');

  async function pay() {
    setError(''); setFailed('');
    try {
      const info = await api('/api/checkout', { orderId: id });
      await loadRazorpay();
      const checkout = new (window as any).Razorpay({
        key: info.keyId, order_id: info.providerOrderId, amount: info.amount, currency: 'INR',
        name: 'QTicket', description: order!.events.title, prefill: { email: info.email, name: info.name },
        theme: { color: '#E50936' },
        timeout: Math.max(60, left), // close the window when the hold ends
        handler: () => setConfirming(true), // NOT proof of payment: we wait for the server
      });
      checkout.on('payment.failed', (r: any) => setFailed(r.error?.description ?? 'The bank declined the payment.'));
      checkout.open();
    } catch (e) { setError(friendly(e)); }
  }

  if (order.status === 'paid') return (
    <State art="ticketok" title="Booking confirmed" text={<>{ref(order.id)} · {order.events.title} · seats {seats}. Payment of {money(order.amount_paise)} received.</>}>
      <Link className="btn" href={`/tickets/${order.id}`}>Show my QR tickets</Link>
    </State>
  );
  if (order.status === 'refund_pending' || order.status === 'refunded') return (
    <State art="coins" title={order.status === 'refunded' ? 'Payment refunded' : 'Refund on the way'}
      text={`We received your ${money(order.amount_paise)} but could not give you the seats (the hold had ended or the event was cancelled). The full amount goes back to you.`}>
      <Link className="btn" href="/tickets">My bookings</Link>
    </State>
  );
  if (confirming) return (
    <State art="hourglass" title="Confirming your payment" text="Please keep this page open. Your ticket appears as soon as Razorpay confirms the money. You will never be charged twice.">
      <Spinner big />
    </State>
  );
  if (order.status === 'released' || left === 0) return (
    <State art="hourglass" title="Your hold has ended" text="The seats are free for others now. Nothing was charged by us.">
      <Link className="btn" href={`/events/${order.event_id}/seats`}>Choose seats again</Link>
    </State>
  );

  return (
    <>
    <Steps at={2} />
    <div className="row top">
      <Card className="grow">
        <div className="row"><img className="thumb" src={order.events.image_url} alt="" /><div><strong>{order.events.title}</strong><br /><span className="muted">{when(order.events.starts_at)} · {order.events.venue}</span></div></div>
        {order.order_items.map((i, n) => <div className="kv" key={n}><span>Seat {i.seats.row_label}{i.seats.seat_no}</span><span>{money(i.price_paise)}</span></div>)}
        <div className="kv total"><span>Total</span><span>{money(order.amount_paise)}</span></div>
      </Card>
      <Card className="side center">
        <span className="muted">Seats held for you</span>
        <div style={{ fontSize: 46, fontWeight: 800 }} className={left < 60 ? 'bad' : ''} role="timer">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</div>
        {failed && <div className="alert shake">Payment failed: {failed} Your seats are still held, try again.</div>}
        <Alert>{error}</Alert>
        <Button className="full" onClick={pay}>Pay {money(order.amount_paise)}</Button>
        <Button className="s full" onClick={async () => { await supabase.rpc('release_order', { p_order: id }); router.push(`/events/${order.event_id}/seats`); }}>Release seats</Button>
        <span className="muted">Razorpay test mode. No real money moves.</span>
      </Card>
    </div>
    </>
  );
}

export default function Page() {
  const { orderId } = useParams<{ orderId: string }>();
  return <BuyerPage><Guard role="buyer" login="/login">{() => <Checkout id={orderId} />}</Guard></BuyerPage>;
}
