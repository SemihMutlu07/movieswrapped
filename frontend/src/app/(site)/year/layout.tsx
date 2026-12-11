import type { Metadata } from 'next';
import type { ReactNode } from 'react';

// One person’s diary, or the empty shell behind the /u/:username rewrite.
// Crawlable so the noindex tag is seen. Open Graph on prepared /u/ pages is separate.
export const metadata: Metadata = {
  robots: { index: false, follow: true },
  alternates: { canonical: '/year' },
};

export default function YearLayout({ children }: { children: ReactNode }) {
  return children;
}
