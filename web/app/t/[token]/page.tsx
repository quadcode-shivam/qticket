'use client';
import { useParams } from 'next/navigation';
import { useEffect } from 'react';
import QRCode from 'qrcode';
import { when } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { Download, type Printable } from '@/lib/ticket';
import { Alert, BuyerPage, Card, Loading, must, State, statusChip, useData } from '@/lib/ui';

type Shared = Omit<Printable, 'code'> & { city: string; status: string; code: string | null; qr?: string };

/** The public page behind a share link. No sign-in: the long random token is the key. */
export default function Page() {
  const { token } = useParams<{ token: string }>();
  const { data, error, reload } = useData(async () => {
    const t = await must<Shared | null>(supabase.rpc('shared_ticket', { p_token: token }));
    return { t: t && { ...t, qr: t.code ? await QRCode.toDataURL(t.code, { width: 440, margin: 2 }) : undefined } };
  }, [token]);
  useEffect(() => { const timer = setInterval(reload, 10000); return () => clearInterval(timer); }, [reload]);
  const t = data?.t;
  return (
    <BuyerPage>
      {error && !data ? <Alert>{error}</Alert> : !data ? <Loading /> : !t ? <State art="search" title="This link is not active" text="The owner switched it off, or the address is wrong." /> : (
        <Card className="center up sharedticket">
          <strong>{t.title}</strong>
          <span className="muted">{when(t.starts_at)} · {t.venue}, {t.city}</span>
          <h2>{t.tier} · Row {t.row_label} Seat {t.seat_no}</h2>
          {t.qr ? <img className="ticket-qr" src={t.qr} alt={`QR code for seat ${t.row_label}${t.seat_no}`} /> : <img className="art" src={`/art/${t.status === 'used' ? 'ticketok' : 'cardx'}.png`} alt="" width={180} />}
          {statusChip(t.status)}
          <span className="muted">{t.status === 'valid' ? 'Show this at the gate. Works once only.' : t.status === 'used' ? 'Already used for entry.' : 'Cancelled: this ticket cannot be used.'}</span>
          {t.code && <Download tickets={[{ ...t, code: t.code }]} />}
        </Card>
      )}
    </BuyerPage>
  );
}
