import type { Metadata } from 'next';

import PrivacyContent from '@/components/year/PrivacyContent';
import { createTranslator } from '@/i18n/createTranslator';
import { DEFAULT_LOCALE } from '@/i18n/locales';

export const metadata: Metadata = { title: createTranslator(DEFAULT_LOCALE).t('privacy.title') };

export default function PrivacyPage() {
  return <PrivacyContent />;
}
