import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

import RootDocument from '@/app/RootDocument';
import { SITE_URL } from '@/lib/seo';

// Guide pages have a URL per language (hreflang), so this group pins
// Turkish in the HTML. Each page sets its own title and canonical.
export const metadata: Metadata = { metadataBase: new URL(SITE_URL) };

export const viewport: Viewport = {
  themeColor: '#0a080d',
  viewportFit: 'cover',
};

export default function TurkishGuidesLayout({ children }: { children: ReactNode }) {
  return <RootDocument locale="tr">{children}</RootDocument>;
}
