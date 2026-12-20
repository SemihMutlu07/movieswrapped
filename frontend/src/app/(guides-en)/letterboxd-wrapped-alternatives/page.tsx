import type { Metadata } from 'next';

import GuideArticle from '@/components/seo/GuideArticle';
import { guideMetadata } from '@/lib/guides';

export const metadata: Metadata = guideMetadata('en', 'letterboxd-wrapped-alternatives');

export default function LetterboxdWrappedAlternativesGuide() {
  return <GuideArticle slug="letterboxd-wrapped-alternatives" />;
}
