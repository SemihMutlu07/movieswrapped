import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';

import LandingDocument from '@/components/seo/LandingDocument';
import { landingFromSlug, landingMetadata } from '@/lib/landings';

export const viewport: Viewport = {
  themeColor: '#14181c',
  viewportFit: 'cover',
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const landing = landingFromSlug(locale);
  if (!landing) return {};
  return landingMetadata(landing);
}

export default async function LocaleLandingLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const landing = landingFromSlug(locale);
  if (!landing) notFound();
  return <LandingDocument locale={landing}>{children}</LandingDocument>;
}
