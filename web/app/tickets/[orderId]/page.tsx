'use client';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect } from 'react';
import QRCode from 'qrcode';
import { supabase } from '@/lib/supabase';
import { ref, when } from '@/lib/format';
import { Download, Share } from '@/lib/ticket';
import { Alert, BuyerPage, Card, Guard, Loading, must, State, statusChip, useData } from '@/lib/ui';

type Ticket = { ticket_id: string; order_id: string; title: string; venue: string; starts_at: string; tier: string; row_label: string; seat_no: number; code: string | null; status: string; qr?: string };

function Tickets({ orderId }: { orderId: string }) {
  const { data, error, reload } = useData(async () => {
    const all = await must<Ticket[]>(supabase.rpc('my_tickets'));
    return Promise.all(all.filter((t) => t.order_id === orderId).map(async (t) => ({ ...t, qr: t.code ? await QRCode.toDataURL(t.code, { width: 440, margin: 2 }) : undefined })));
  }, [orderId]);
  useEffect(() => { const timer = setInterval(reload, 10000); return () => clearInterval(timer); }, [reload]); // show "used" after the gate scan

  if (error && !data) return <Alert>{error}</Alert>;
  if (!data) return <Loading />;
  if (!data.length) return <State art="search" title="No tickets for this booking"><Link className="btn" href="/tickets">My tickets</Link></State>;
  const valid = data.flatMap((t) => (t.code ? [{ ...t, code: t.code }] : []));
  return (
    <>
    {valid.length > 1 && <div className="row end"><Download tickets={valid} label={`Download all ${valid.length}`} /></div>}
    <div className="grid">
      {data.map((t) => (
        <Card key={t.ticket_id} className="center up">
          <strong>{t.title}</strong>
          <span className="muted">{when(t.starts_at)} · {t.venue}</span>
          <h2>{t.tier} · Row {t.row_label} Seat {t.seat_no}</h2>
          {t.qr ? <img className="ticket-qr" src={t.qr} alt={`QR code for seat ${t.row_label}${t.seat_no}`} />
            : <img className="art" src={`/art/${t.status === 'used' ? 'ticketok' : 'cardx'}.png`} alt="" width={180} />}
          {statusChip(t.status)}
          <span className="muted">{t.status === 'valid' ? 'Show this at the gate. Works once only.' : t.status === 'used' ? 'Already used for entry.' : 'Cancelled: this ticket cannot be used.'}</span>
          <span className="muted">{ref(t.order_id)}</span>
          {t.code && <><Download tickets={[{ ...t, code: t.code }]} /><Share ticketId={t.ticket_id} title={t.title} /></>}
        </Card>
      ))}
    </div>
    </>
  );
}

export default function Page() {
  const { orderId } = useParams<{ orderId: string }>();
  return <BuyerPage><Link href="/tickets"><ArrowLeft size={14} aria-hidden /> My tickets</Link><Guard role="buyer" login="/login">{() => <Tickets orderId={orderId} />}</Guard></BuyerPage>;
}
