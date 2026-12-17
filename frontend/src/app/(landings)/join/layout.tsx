import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

import LandingDocument from '@/components/seo/LandingDocument';
import { landingMetadata } from '@/lib/landings';

export const metadata: Metadata = landingMetadata('en');

export const viewport: Viewport = {
  themeColor: '#0a080d',
  viewportFit: 'cover',
};

export default function JoinLayout({ children }: { children: ReactNode }) {
  return <LandingDocument locale="en">{children}</LandingDocument>;
}
