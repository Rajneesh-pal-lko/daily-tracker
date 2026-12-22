import type { Metadata, Viewport } from 'next';
import { Pacifico, Poppins } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';

const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '800'], variable: '--font-body' });
const pacifico = Pacifico({ subsets: ['latin'], weight: '400', variable: '--font-script' });
const base = process.env.NEXT_PUBLIC_BASE_PATH || '';

export const metadata: Metadata = {
  title: 'My daily tracker',
  description: 'A daily habit tracker and journal that keeps your data in your own Google Sheet.',
  manifest: `${base}/manifest.webmanifest`,
  icons: { icon: `${base}/icons/icon-192.png`, apple: `${base}/icons/icon-192.png` },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#1f4b54' };

/* The page may only talk to Google Apps Script. Next.js needs its inline start-up scripts. */
const csp = [
  "default-src 'self'", "script-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data:",
  "connect-src 'self' https://script.google.com https://script.googleusercontent.com", "base-uri 'none'", "object-src 'none'",
].join('; ');

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${poppins.variable} ${pacifico.variable}`}>
      <head>{process.env.NODE_ENV === 'production' && <meta httpEquiv="Content-Security-Policy" content={csp} />}</head>
      <body>{children}</body>
    </html>
  );
}
