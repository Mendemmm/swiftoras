import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import type { ReactNode } from 'react';
import { IconDefinitions } from './ui/icons';
import { SessionSync } from './ui/session-sync';
import { NavigationFeedback, ToastProvider } from './ui/site-feedback';
import { brandName } from './lib/brand';
import logo from '../assets/Logo.png';
import './globals.css';

export const metadata: Metadata = {
  title: brandName,
  icons: { icon: logo.src },
  description: `${brandName} brings parcel delivery, road transport, warehousing, and freight together with delivery tracking.`,
};

export const viewport: Viewport = {
  themeColor: '#080808',
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <IconDefinitions />
        <SessionSync />
        <ToastProvider>
          <Suspense fallback={null}><NavigationFeedback /></Suspense>
          <main className="site-app min-h-svh w-full" aria-label={brandName}>{children}</main>
        </ToastProvider>
      </body>
    </html>
  );
}
