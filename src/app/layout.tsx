import type { Metadata, Viewport } from 'next';
import './globals.css';
import { PwaRegistrar } from '@/components/pwa/PwaRegistrar';

export const metadata: Metadata = {
  title: 'Nuestra Historia — Bitácora Íntima de Pareja',
  description:
    'PWA móvil-first para parejas: contadores en vivo, calendario de citas, línea del tiempo, dossier de gustos y preguntas semanales.',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Nuestra Historia',
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: '/icons/icon.svg',
    apple: '/icons/icon.svg',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#8C4A52',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body className="antialiased selection:bg-[#8C4A52]/20 selection:text-[#8C4A52]">
        <PwaRegistrar />
        {children}
      </body>
    </html>
  );
}
