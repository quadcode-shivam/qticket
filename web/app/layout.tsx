import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/inter';
import './globals.css';
import { Providers } from '@/lib/providers';
import { ScrollRail } from '@/lib/scrollrail';

export const metadata: Metadata = { title: 'QTicket', description: 'Book reserved seats for live events', icons: { icon: '/logo.png' } };
export const viewport: Viewport = { themeColor: '#f5f5f7' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}<Providers /><ScrollRail /></body>
    </html>
  );
}
