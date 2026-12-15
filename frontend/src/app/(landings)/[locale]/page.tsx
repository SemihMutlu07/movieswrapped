import { notFound } from 'next/navigation';

import LandingExplainer from '@/components/seo/LandingExplainer';
import WaitlistSignup from '@/components/year/WaitlistSignup';
import { LANDING_SLUG, landingFromSlug, showsWaitlistForm } from '@/lib/landings';

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.values(LANDING_SLUG).map((locale) => ({ locale }));
}

export default async function LocaleLandingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const landing = landingFromSlug(locale);
  if (!landing) notFound();
  const form = showsWaitlistForm(landing);
  return (
    <>
      {form ? <WaitlistSignup /> : null}
      <LandingExplainer locale={landing} showPoster={!form} />
    </>
  );
}
