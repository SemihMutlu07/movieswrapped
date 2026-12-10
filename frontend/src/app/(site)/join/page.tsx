import type { Metadata } from 'next';

import FaqJsonLd from '@/components/seo/FaqJsonLd';
import WaitlistSignup from '@/components/year/WaitlistSignup';
import { DEFAULT_LOCALE } from '@/i18n/locales';
import { OG_LANDING_IMAGE, SITE_URL, seoByLocale } from '@/lib/seo';

const copy = seoByLocale[DEFAULT_LOCALE];

// Until Dec 31, 2026, Netlify 302s "/" here. This URL is what crawlers receive,
// so it carries its own canonical instead of pointing at the redirecting root.
export const metadata: Metadata = {
  title: { absolute: copy.title },
  description: copy.description,
  alternates: { canonical: '/join' },
  openGraph: {
    type: 'website',
    url: `${SITE_URL}/join`,
    siteName: 'Movies Wrapped',
    title: copy.title,
    description: copy.description,
    images: [{ url: OG_LANDING_IMAGE, width: 1200, height: 630, alt: copy.ogAlt }],
  },
  twitter: {
    card: 'summary_large_image',
    title: copy.title,
    description: copy.description,
    images: [OG_LANDING_IMAGE],
  },
  robots: { index: true, follow: true },
};

export default function JoinPage() {
  return (
    <>
      <FaqJsonLd locale={DEFAULT_LOCALE} path="/join" />
      <WaitlistSignup />
    </>
  );
}
