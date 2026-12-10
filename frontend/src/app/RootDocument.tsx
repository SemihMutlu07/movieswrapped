import { Suspense, type ReactNode } from 'react';
import { Anton, Fraunces, Manrope, Syne } from 'next/font/google';

import { ErrorBoundary } from '@/components/ErrorBoundary';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import PageViewTracker from '@/components/PageViewTracker';
import { I18nProvider } from '@/i18n/I18nProvider';
import { DEFAULT_LOCALE, LOCALE_BOOT_SCRIPT, type Locale } from '@/i18n/locales';
import { OG_SHARE_IMAGE, SITE_URL, seoByLocale } from '@/lib/seo';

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

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['700', '900'],
  style: ['normal', 'italic'],
  variable: '--font-fraunces',
});

export default function RootDocument({
  children,
  locale,
  showLanguageSwitcher = false,
}: {
  children: ReactNode;
  /** Pin a language (tooling routes). Omit to follow the visitor's choice. */
  locale?: Locale;
  showLanguageSwitcher?: boolean;
}) {
  const description = seoByLocale[locale ?? DEFAULT_LOCALE].description;
  // Static HTML is Turkish (or the pinned language); the visitor's language
  // is applied on the client.
  // FAQPage JSON-LD lives on the homepage only, next to the visible FAQ.
  // Guide routes ship their own graph so this one is not repeated.
  const jsonLd = {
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
        logo: `${SITE_URL}${OG_SHARE_IMAGE}`,
        description,
      },
      {
        '@type': 'WebApplication',
        '@id': `${SITE_URL}/#webapp`,
        name: 'Movies Wrapped',
        url: SITE_URL,
        description,
        // People search the product as Letterboxd Wrapped. The name stays
        // Movies Wrapped; this line is the disambiguation answer engines quote.
        alternateName: [
          'Letterboxd Wrapped',
          'Letterboxd Wrapped 2026',
          'Letterboxd year in review',
          'Letterboxd stats 2026',
          'Letterboxd Wrapped Türkçe',
        ],
        disambiguatingDescription:
          'Independent of Letterboxd. Not the official January recap. Does not ask for a Letterboxd password.',
        applicationCategory: 'EntertainmentApplication',
        operatingSystem: 'Any',
        isAccessibleForFree: true,
        inLanguage: ['en', 'tr'],
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
          availability: 'https://schema.org/InStock',
        },
      },
    ],
  };
  return (
    // The boot script sets lang and a pending flag before hydration.
    <html lang={locale ?? DEFAULT_LOCALE} suppressHydrationWarning>
      <head>
        {locale ? null : <script dangerouslySetInnerHTML={{ __html: LOCALE_BOOT_SCRIPT }} />}
        <meta name="google-site-verification" content="uwLVZKp-vZ9CHJu1eVp99-ffatpP80y1uFvucHLQs0U" />
        <link rel="icon" type="image/png" sizes="16x16" href="/assets/favicon-16x16.png" />
        <link rel="icon" type="image/png" sizes="32x32" href="/assets/favicon-32x32.png" />
        <link rel="icon" type="image/png" sizes="48x48" href="/assets/favicon-48x48.png" />
        <link rel="icon" type="image/png" sizes="192x192" href="/assets/favicon-192x192.png" />
        <link rel="apple-touch-icon" sizes="180x180" href="/assets/favicon-180x180.png" />
        <link rel="shortcut icon" href="/favicon.ico" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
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
