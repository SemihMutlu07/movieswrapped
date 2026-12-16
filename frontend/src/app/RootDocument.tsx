import { Suspense, type ReactNode } from 'react';
import localFont from 'next/font/local';
import { Anton, Manrope, Syne } from 'next/font/google';

import { ErrorBoundary } from '@/components/ErrorBoundary';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import PageViewTracker from '@/components/PageViewTracker';
import { I18nProvider } from '@/i18n/I18nProvider';
import { DEFAULT_LOCALE, LOCALE_BOOT_SCRIPT, type Locale } from '@/i18n/locales';
import { SITE_URL, seoByLocale } from '@/lib/seo';

import './globals.css';

const syne = Syne({
  subsets: ['latin'],
  weight: ['500', '700', '800'],
  variable: '--font-syne',
});

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-manrope',
});

// Poster face for the 2026 waitlist, matching the waitlist emails.
const anton = Anton({
  subsets: ['latin', 'latin-ext'],
  weight: '400',
  variable: '--font-anton',
});

// Checked-in latin files. next/font/google downloads Fraunces during `next build`,
// and a non-CSS response from Google fails the whole frontend CI job.
const fraunces = localFont({
  src: [
    { path: './fonts/Fraunces-latin.woff2', weight: '700 900', style: 'normal' },
    { path: './fonts/Fraunces-latin-italic.woff2', weight: '700 900', style: 'italic' },
  ],
  display: 'swap',
  adjustFontFallback: 'Times New Roman',
  variable: '--font-fraunces',
});

export default function RootDocument({
  children,
  locale,
  htmlLang,
  jsonLd,
  showLanguageSwitcher = false,
}: {
  children: ReactNode;
  /** Pin a language (tooling routes). Omit to follow the visitor's choice. */
  locale?: Locale;
  /** BCP 47 tag when the page is not the en/tr UI (zh-Hant-TW, es, …). */
  htmlLang?: string;
  /** Replaces the default WebSite / Organization / WebApplication graph. */
  jsonLd?: object;
  showLanguageSwitcher?: boolean;
}) {
  const description = seoByLocale[locale ?? DEFAULT_LOCALE].description;
  // Static HTML is Turkish (or the pinned language); the visitor's language
  // is applied on the client. Landing pages pass their own graph, including FAQPage.
  // Guide routes ship their own article graph so this one is not the FAQ.
  const defaultJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        url: SITE_URL,
        name: 'Movies Wrapped',
        description,
        publisher: { '@id': `${SITE_URL}/#organization` },
        inLanguage: ['en', 'tr'],
      },
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: 'Movies Wrapped',
        url: SITE_URL,
        logo: `${SITE_URL}/assets/favicon-512x512.png`,
        description,
      },
      {
        '@type': 'WebApplication',
        '@id': `${SITE_URL}/#webapp`,
        name: 'Movies Wrapped',
        url: SITE_URL,
        description,
        applicationCategory: 'EntertainmentApplication',
        operatingSystem: 'Any',
        inLanguage: ['en', 'tr'],
        alternateName: ['Letterboxd Wrapped', 'Letterboxd Wrapped 2026', 'Letterboxd year in review'],
        disambiguatingDescription:
          'Movies Wrapped is free and fan-made. It is not affiliated with, endorsed by, or sponsored by Letterboxd, and it does not ask for a Letterboxd password.',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
          availability: 'https://schema.org/InStock',
        },
      },
    ],
  };
  const structuredData = jsonLd ?? defaultJsonLd;
  const lang = htmlLang ?? locale ?? DEFAULT_LOCALE;
  return (
    // The boot script sets lang and a pending flag before hydration.
    <html lang={lang} suppressHydrationWarning>
      <head>
        {locale ? null : <script dangerouslySetInnerHTML={{ __html: LOCALE_BOOT_SCRIPT }} />}
        <meta name="google-site-verification" content="uwLVZKp-vZ9CHJu1eVp99-ffatpP80y1uFvucHLQs0U" />
        <link rel="icon" type="image/svg+xml" href="/icon.svg" />
        <link rel="icon" type="image/png" sizes="16x16" href="/assets/favicon-16x16.png" />
        <link rel="icon" type="image/png" sizes="32x32" href="/assets/favicon-32x32.png" />
        <link rel="icon" type="image/png" sizes="48x48" href="/assets/favicon-48x48.png" />
        <link rel="icon" type="image/png" sizes="192x192" href="/assets/favicon-192x192.png" />
        <link rel="apple-touch-icon" sizes="180x180" href="/assets/favicon-180x180.png" />
        <link rel="shortcut icon" href="/favicon.ico" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
      </head>
      <body className={`${manrope.variable} ${syne.variable} ${fraunces.variable} ${anton.variable} bg-[#14181c] text-white antialiased`}>
        <I18nProvider locale={locale}>
          <ErrorBoundary>
            {/* No Suspense boundary: a late-hydrating boundary would meet the
                visitor's language against English server HTML. */}
            {showLanguageSwitcher ? <LanguageSwitcher /> : null}
            {children}
            <Suspense fallback={null}>
              <PageViewTracker />
            </Suspense>
          </ErrorBoundary>
        </I18nProvider>
      </body>
    </html>
  );
}
