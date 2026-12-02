import { notFound } from 'next/navigation';

import WaitlistSignup from '@/components/year/WaitlistSignup';
import { isLocale } from '@/i18n/locales';

export default async function JoinPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <WaitlistSignup locale={locale} />;
}
