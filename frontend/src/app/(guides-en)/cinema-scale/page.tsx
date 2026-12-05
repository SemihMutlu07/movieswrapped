import type { Metadata } from 'next';

import GuideArticle from '@/components/seo/GuideArticle';
import { guideMetadata } from '@/lib/guides';

export const metadata: Metadata = guideMetadata('en', 'cinema-scale');

export default function CinemaScaleGuide() {
  return <GuideArticle slug="cinema-scale" />;
}
