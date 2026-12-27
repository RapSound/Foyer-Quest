import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/fredoka';
import './globals.css';

const base = process.env.NEXT_PUBLIC_BASE_PATH || '';

export const metadata: Metadata = {
  title: 'FOYER QUEST — Les missions du foyer en aventure',
  description: 'Plateforme familiale : missions, XP, niveaux et récompenses pour organiser la vie du foyer.',
  manifest: `${base}/manifest.webmanifest`,
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'Foyer Quest' },
  icons: { icon: `${base}/icons/icon.svg` },
};

export const viewport: Viewport = {
  themeColor: '#1d2a6b',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body className="antialiased">{children}</body>
    </html>
  );
}
