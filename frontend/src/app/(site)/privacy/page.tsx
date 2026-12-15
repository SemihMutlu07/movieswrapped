import type { Metadata } from 'next';

import PrivacyContent from '@/components/year/PrivacyContent';
import { createTranslator } from '@/i18n/createTranslator';
import { DEFAULT_LOCALE } from '@/i18n/locales';

const privacy = createTranslator(DEFAULT_LOCALE);

export const metadata: Metadata = {
  title: privacy.t('privacy.title'),
  description: privacy.t('privacy.intro'),
  alternates: { canonical: '/privacy' },
  robots: { index: true, follow: true },
};

export default function PrivacyPage() {
  return <PrivacyContent />;
}
