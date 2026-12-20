import type { Metadata } from 'next';

import GuideArticle from '@/components/seo/GuideArticle';
import { guideMetadata } from '@/lib/guides';

export const metadata: Metadata = guideMetadata('tr', 'letterboxd-wrapped-alternatives');

export default function LetterboxdWrappedAlternativesGuideTr() {
  return <GuideArticle slug="letterboxd-wrapped-alternatives" />;
}
