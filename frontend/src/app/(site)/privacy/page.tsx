import type { Metadata } from 'next';

import PrivacyContent from '@/components/year/PrivacyContent';
import { createTranslator } from '@/i18n/createTranslator';
import { DEFAULT_LOCALE } from '@/i18n/locales';

const tr = createTranslator(DEFAULT_LOCALE);

export const metadata: Metadata = {
  title: tr.t('privacy.title'),
  description: tr.t('privacy.intro'),
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
  return <PrivacyContent />;
}
