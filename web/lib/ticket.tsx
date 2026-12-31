'use client';
/** Ticket download (PDF) and the public share link. */
import { Link2, Mail, MessageCircle } from 'lucide-react';
import QRCode from 'qrcode';
import { useState } from 'react';
import { CopyButton } from '@/vendor/beui/components/motion/copy-button';
import { DownloadButton } from '@/vendor/beui/components/motion/download-button';
import { ShareButton } from '@/vendor/beui/components/motion/share-button';
import { ref, when } from './format';
import { HoldButton } from './motion';
import { supabase } from './supabase';
import { must, useToast } from './ui';

export type Printable = { title: string; venue: string; starts_at: string; tier: string; row_label: string; seat_no: number; code: string; order_id?: string };

/** One A6 page per ticket, built in the browser. */
export async function downloadPdf(tickets: Printable[]) {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ unit: 'mm', format: 'a6' });
  for (const [i, t] of tickets.entries()) {
    if (i) pdf.addPage();
    pdf.setFillColor(229, 9, 54); pdf.rect(0, 0, 105, 22, 'F');
    pdf.setTextColor(255); pdf.setFontSize(18); pdf.text('QTicket', 8, 14);
    pdf.setTextColor(20); pdf.setFontSize(15);
    pdf.text(pdf.splitTextToSize(t.title, 89), 8, 33);
    pdf.setFontSize(10); pdf.text(when(t.starts_at), 8, 47); pdf.text(pdf.splitTextToSize(t.venue, 89), 8, 53);
    pdf.setFontSize(13); pdf.text(`${t.tier}  ·  Row ${t.row_label}  Seat ${t.seat_no}`, 8, 66);
    pdf.addImage(await QRCode.toDataURL(t.code, { width: 600, margin: 1 }), 'PNG', 22, 72, 61, 61);
    pdf.setFontSize(9); pdf.setTextColor(90);
    pdf.text('Valid for one entry. Keep this QR code private.', 52.5, 140, { align: 'center' });
    if (t.order_id) pdf.text(ref(t.order_id), 52.5, 145, { align: 'center' });
  }
  pdf.save(`qticket-${tickets[0].title.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase()}.pdf`);
}

export const Download = ({ tickets, label = 'Download ticket' }: { tickets: Printable[]; label?: string }) => (
  <DownloadButton key={label} labels={{ download: label }} onDownload={async (report) => { report(0.3); await downloadPdf(tickets); report(1); }} />
);

/** Anyone with the link can show this ticket at the gate, so the buyer can switch it off again. */
export function Share({ ticketId, title }: { ticketId: string; title: string }) {
  const toast = useToast();
  const [link, setLink] = useState('');
  async function create() {
    try { const token = await must<string>(supabase.rpc('share_ticket', { p_ticket: ticketId })); setLink(`${location.origin}/t/${token}`); } catch (e) { toast.fail(e); }
  }
  async function stop() {
    try { await must(supabase.rpc('unshare_ticket', { p_ticket: ticketId })); setLink(''); toast.ok('Link switched off'); } catch (e) { toast.fail(e); }
  }
  if (!link) return <button type="button" className="btn s" onClick={create}><Link2 size={16} aria-hidden /> Share this ticket</button>;
  const text = `My ticket for ${title}: ${link}`;
  return (
    <div className="col sharebox">
      <div className="row linkrow"><input readOnly value={link} aria-label="Public ticket link" onFocus={(e) => e.target.select()} /><CopyButton value={link} /></div>
      <ShareButton actions={[
        { id: 'copy', label: 'Copy link', doneLabel: 'Copied', icon: <Link2 className="size-4" /> },
        { id: 'whatsapp', label: 'WhatsApp', icon: <MessageCircle className="size-4" /> },
        { id: 'email', label: 'Email', icon: <Mail className="size-4" /> },
      ]} onAction={(id) => {
        if (id === 'copy') return navigator.clipboard.writeText(link);
        window.open(id === 'whatsapp' ? `https://wa.me/?text=${encodeURIComponent(text)}` : `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(text)}`, '_blank', 'noopener');
      }} />
      <span className="muted">Anyone with this link can use the ticket once at the gate. Send it only to the person who will attend.</span>
      <HoldButton onConfirm={stop}>Hold to switch off the link</HoldButton>
    </div>
  );
}
