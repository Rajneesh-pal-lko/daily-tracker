import type { Metadata, Viewport } from 'next';
import { Figtree, Gabarito } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';

const figtree = Figtree({ subsets: ['latin'], variable: '--font-body' });
const gabarito = Gabarito({ subsets: ['latin'], variable: '--font-title' });
const base = process.env.NEXT_PUBLIC_BASE_PATH || '';

export const metadata: Metadata = {
  title: 'My daily tracker',
  description: 'A daily habit tracker and journal that keeps your data in your own Google Sheet.',
  manifest: `${base}/manifest.webmanifest`,
  icons: { icon: `${base}/icons/icon-192.png`, apple: `${base}/icons/icon-192.png` },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: [{ media: '(prefers-color-scheme: light)', color: '#ffd02e' }, { media: '(prefers-color-scheme: dark)', color: '#24242d' }] };

/* The page may only talk to Google Apps Script. Next.js needs its inline start-up scripts. */
const csp = [
  "default-src 'self'", "script-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data:",
  "connect-src 'self' https://script.google.com https://script.googleusercontent.com", "base-uri 'none'", "object-src 'none'",
].join('; ');

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${figtree.variable} ${gabarito.variable}`}>
      <head>{process.env.NODE_ENV === 'production' && <meta httpEquiv="Content-Security-Policy" content={csp} />}</head>
      <body>{children}</body>
    </html>
  );
}
