import type { Metadata } from 'next';

import YearWrapped from '@/components/year/YearWrapped';

// A diary lookup, including the Netlify rewrite that serves unknown
// /u/:username paths as this page. One person's films should not compete
// with the product query, and an open username rewrite must not be an
// infinite set of indexable URLs. Open Graph on /u/<prepared> still shares.
export const metadata: Metadata = {
  robots: { index: false, follow: true },
  alternates: { canonical: '/year' },
};

export default function YearPage() {
  return <YearWrapped />;
}
