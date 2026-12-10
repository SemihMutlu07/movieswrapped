import type { Metadata } from 'next';

import LetterboxdLanding from '@/components/LetterboxdLanding';
import FaqJsonLd from '@/components/seo/FaqJsonLd';
import { DEFAULT_LOCALE } from '@/i18n/locales';

// The ZIP / username analyzer. During the December waitlist "/" redirects to
// /join (see netlify.toml), so this is where the analyzer stays reachable.
// Canonical stays /upload while that redirect is up. Pointing it at "/" would
// tell Google this page is the waitlist.
export const metadata: Metadata = { alternates: { canonical: '/upload' } };

export default function UploadPage() {
  return (
    <>
      <FaqJsonLd locale={DEFAULT_LOCALE} path="/upload" />
      <LetterboxdLanding />
    </>
  );
}
