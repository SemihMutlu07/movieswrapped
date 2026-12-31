import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { YEAR_HTML_DROP_GATE_SCRIPT } from '@/lib/yearHtmlDropGate';

// One person’s diary, or the empty shell behind the /u/:username rewrite.
// Crawlable so the noindex tag is seen. Open Graph on prepared /u/ pages is separate.
export const metadata: Metadata = {
  robots: { index: false, follow: true },
  alternates: { canonical: '/year' },
};

export default function YearLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {/* Temporary until 1 Jan 2027: production /year.html goes to /join. Pretty /year stays on the #235 unlock. */}
      <script dangerouslySetInnerHTML={{ __html: YEAR_HTML_DROP_GATE_SCRIPT }} />
      {children}
    </>
  );
}
