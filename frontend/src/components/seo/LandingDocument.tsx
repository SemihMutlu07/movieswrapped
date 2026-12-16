import type { ReactNode } from 'react';

import RootDocument from '@/app/RootDocument';
import type { Locale } from '@/i18n/locales';
import { HREFLANG, landingJsonLd, type LandingLocale } from '@/lib/landings';

import '@/components/year/join.css';

/** Pins <html lang> and the landing JSON-LD. The signup form only has en/tr copy. */
export default function LandingDocument({
  locale,
  children,
}: {
  locale: LandingLocale;
  children: ReactNode;
}) {
  const i18nLocale: Locale = locale === 'tr' ? 'tr' : 'en';
  return (
    <RootDocument htmlLang={HREFLANG[locale]} locale={i18nLocale} jsonLd={landingJsonLd(locale)}>
      {children}
    </RootDocument>
  );
}
