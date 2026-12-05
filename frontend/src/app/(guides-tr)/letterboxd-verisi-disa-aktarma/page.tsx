import type { Metadata } from 'next';

import GuideArticle from '@/components/seo/GuideArticle';
import { guideMetadata } from '@/lib/guides';

export const metadata: Metadata = guideMetadata('tr', 'export-letterboxd-data');

export default function ExportLetterboxdDataGuideTr() {
  return <GuideArticle slug="export-letterboxd-data" />;
}
