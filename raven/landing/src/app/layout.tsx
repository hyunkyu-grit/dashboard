import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';

/* Paperlogy, self-hosted. It is not on Google Fonts - the API returns 400 for it
 * while a control request succeeds - so the weights are carried in this repo and
 * inlined at build time. Nothing is fetched from a font CDN at runtime, so the
 * page makes no third-party request at all.
 *
 * Licence is SIL OFL 1.1; the notice travels with the files in
 * `src/app/fonts/LICENSE-Paperlogy.md`.
 *
 * `display: 'block'` rather than 'swap', following the canon's reasoning for
 * Pretendard: a swap repaints at a different metric and the column widths jump. */
const paperlogy = localFont({
  src: [
    { path: './fonts/Paperlogy-3Light.woff2', weight: '300', style: 'normal' },
    { path: './fonts/Paperlogy-4Regular.woff2', weight: '400', style: 'normal' },
    { path: './fonts/Paperlogy-5Medium.woff2', weight: '500', style: 'normal' },
    { path: './fonts/Paperlogy-6SemiBold.woff2', weight: '600', style: 'normal' },
  ],
  display: 'block',
  variable: '--font-paperlogy',
});

/* Indexing guard 1 of 3: robots metadata on every route (the layout applies it
 * to all of them). 2 is the X-Robots-Tag header in next.config.ts, 3 is
 * public/robots.txt. */
export const metadata: Metadata = {
  title: 'Raven',
  description: 'Internal platform. Authorized users only.',
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false },
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'dark',
  /* The one colour literal outside the token file, and it has to be: this is
   * build-time metadata, so it cannot read a CSS variable. `verify-handover.mjs`
   * asserts it still equals `--ground`, which is how the duplicate is kept
   * honest rather than merely apologised for.
   *
   * 2026-11-24: #00193c (navy) -> #121315, with --ground, on owner decision D1. */
  themeColor: '#121315',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={paperlogy.variable}>
      <body>
        {/* With no JavaScript, nothing drives the entrance animations, so the
            elements that carry an entrance state would stay at opacity 0. Pin
            them. Same selector as the reduced-motion rule in globals.css. */}
        <noscript>
          <style>{'[data-reveal],[data-reveal]>*{opacity:1!important;transform:none!important}'}</style>
        </noscript>
        <a className="skip" href="#main">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
