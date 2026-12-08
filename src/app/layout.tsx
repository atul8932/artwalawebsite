import type { Metadata, Viewport } from 'next';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/600.css';
import '@fontsource/poppins/700.css';
import '@fontsource/poppins/800.css';
import '@fontsource/hind/400.css';
import '@fontsource/hind/500.css';
import '@fontsource/hind/600.css';
import './globals.css';
import { siteUrl } from '@/config/site';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: 'Artwala Academy Portrait Course', template: '%s · Artwala Academy' },
  description:
    '45 classes mein zero se realistic portrait. Harsh Vardhan aur Megha Sharma ke saath, Hinglish mein.',
  applicationName: 'Artwala Academy',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/icons/icon-192.png', sizes: '192x192' },
    ],
    apple: '/icons/apple-touch-icon.png',
  },
  formatDetection: { telephone: false },
  verification: process.env.GOOGLE_SITE_VERIFICATION
    ? { google: process.env.GOOGLE_SITE_VERIFICATION }
    : undefined,
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#28003f',
  colorScheme: 'light',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hi-Latn">
      <body>{children}</body>
    </html>
  );
}
