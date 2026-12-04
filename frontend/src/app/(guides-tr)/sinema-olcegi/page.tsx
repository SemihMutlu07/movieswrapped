import type { Metadata } from 'next';

import GuideArticle from '@/components/seo/GuideArticle';
import { guideMetadata } from '@/lib/guides';

export const metadata: Metadata = guideMetadata('tr', 'cinema-scale');

export default function CinemaScaleGuideTr() {
  return <GuideArticle slug="cinema-scale" />;
}
