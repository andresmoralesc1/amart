import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://amart.andresmorales.com.co'),
  title: 'Bocetos de Piel — Galería de Arte | Andrés Morales',
  description:
    'Explora la colección de obras originales de Andrés Morales: series Yoga, Shibari, Anatomía Botánica, Maternidad y Figura Humana.',
  icons: {
    icon: '/favicon-32x32.png',
    apple: '/apple-touch-icon.png',
  },
  openGraph: {
    title: 'Bocetos de Piel — Galería de Arte | Andrés Morales',
    description:
      'Explora la colección de obras originales de Andrés Morales: series Yoga, Shibari, Anatomía Botánica, Maternidad y Figura Humana.',
    url: 'https://amart.andresmorales.com.co',
    siteName: 'AmArt — Andrés Morales',
    images: [{ url: '/art/og-amart-v2.jpg', width: 1200, height: 630 }],
    locale: 'es_CO',
    type: 'website',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
