import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

import RootDocument from '@/app/RootDocument';
import { DEFAULT_LOCALE } from '@/i18n/locales';
import { OG_LANDING_IMAGE, SITE_URL, seoByLocale } from '@/lib/seo';

const copy = seoByLocale[DEFAULT_LOCALE];

// One URL per page. Static HTML and metadata are Turkish; the visitor's
// language (?lang=, saved choice, browser) is applied on the client.
// The guides live in (guides-en) and (guides-tr): a URL per language.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: copy.title,
  description: copy.description,
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    url: SITE_URL,
    siteName: 'Movies Wrapped',
    title: copy.title,
    description: copy.description,
    images: [{
      url: OG_LANDING_IMAGE,
      width: 1200,
      height: 630,
      alt: copy.ogAlt,
    }],
  },
  twitter: {
    card: 'summary_large_image',
    title: copy.title,
    description: copy.description,
    images: [OG_LANDING_IMAGE],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: '#14181c',
  viewportFit: 'cover',
};

export default function SiteLayout({ children }: { children: ReactNode }) {
  return <RootDocument showLanguageSwitcher>{children}</RootDocument>;
}
