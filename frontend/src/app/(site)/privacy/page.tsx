import type { Metadata } from 'next';

import PrivacyContent from '@/components/year/PrivacyContent';
import { createTranslator } from '@/i18n/createTranslator';

export const metadata: Metadata = { title: createTranslator('en').t('privacy.title') };

export default function PrivacyPage() {
  return <PrivacyContent />;
}
