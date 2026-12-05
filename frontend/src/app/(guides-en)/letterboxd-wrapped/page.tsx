import type { Metadata } from 'next';

import GuideArticle from '@/components/seo/GuideArticle';
import { guideMetadata } from '@/lib/guides';

export const metadata: Metadata = guideMetadata('en', 'letterboxd-wrapped');

export default function LetterboxdWrappedGuide() {
  return <GuideArticle slug="letterboxd-wrapped" />;
}
