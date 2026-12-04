import type { Metadata } from 'next';

import GuideArticle from '@/components/seo/GuideArticle';
import { guideMetadata } from '@/lib/guides';

export const metadata: Metadata = guideMetadata('tr', 'letterboxd-wrapped');

export default function LetterboxdWrappedGuideTr() {
  return <GuideArticle slug="letterboxd-wrapped" />;
}
