import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

import RootDocument from '@/app/RootDocument';
import { SITE_URL } from '@/lib/seo';

// Guide pages have a URL per language (hreflang), so this group pins
// English in the HTML. Each page sets its own title and canonical.
export const metadata: Metadata = { metadataBase: new URL(SITE_URL) };

export const viewport: Viewport = {
  themeColor: '#14181c',
  viewportFit: 'cover',
};

export default function EnglishGuidesLayout({ children }: { children: ReactNode }) {
  return <RootDocument locale="en" showLanguageSwitcher>{children}</RootDocument>;
}
