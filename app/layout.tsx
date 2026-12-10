import type { ReactNode } from 'react';
import { headers } from 'next/headers';
import { asset } from '@/lib/cv.ts';
import ArrancarCv from '@/components/ArrancarCv.tsx';

export default async function Layout({ children }: { children: ReactNode }) {
  const h = await headers();
  const lang = h.get('x-cv-lang') === 'en' ? 'en' : 'es';
  const nonce = h.get('x-nonce') ?? undefined;
  // Vercel Web Analytics (sin cookies): solo en producción y con ANALITICA=on, que se pone en Vercel
  // después de activar Analytics en el proyecto (antes, su script no existe y daría un 404).
  const analitica = process.env.VERCEL_ENV === 'production' && process.env.ANALITICA === 'on';

  return (
    // tema.js pone data-theme en <html> antes de hidratar: es intencional, no un error.
    <html lang={lang} suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#0d2142" media="(prefers-color-scheme: light)" />
        <meta name="theme-color" content="#061026" media="(prefers-color-scheme: dark)" />
        <meta name="color-scheme" content="light dark" />
        <link rel="icon" href={asset('favicon.svg')} type="image/svg+xml" />
        <link rel="apple-touch-icon" href={asset('apple-touch-icon.png')} />
        <link rel="preload" href="/assets/fonts/ibm-plex-sans-400.woff2" as="font" type="font/woff2" crossOrigin="" />
        {/* tema.js va antes del CSS y sin defer: aplica el tema guardado antes de pintar. */}
        <script src={asset('tema.js')} nonce={nonce} />
        <link rel="stylesheet" href={asset('style.css')} />
        {/* Mismo dominio y con nonce: la CSP lo permite; lo inserta el HTML, así que Trusted Types no aplica. */}
        {analitica && <script defer src="/_vercel/insights/script.js" nonce={nonce} />}
      </head>
      <body>
        {children}
        <ArrancarCv srcs={[asset('cv.js'), asset('monitor.js')]} nonce={nonce} />
      </body>
    </html>
  );
}
