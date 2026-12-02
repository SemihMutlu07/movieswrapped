import { notFound } from 'next/navigation';

import YearWrapped from '@/components/year/YearWrapped';
import { isLocale } from '@/i18n/locales';

export default async function YearPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <YearWrapped locale={locale} />;
}
