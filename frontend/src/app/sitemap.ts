import type { MetadataRoute } from 'next';

import { GUIDE_SITEMAP_PRIORITY, GUIDE_SLUGS } from '@/lib/guides';
import { SITE_URL } from '@/lib/seo';

// Source of truth for /sitemap.xml (no public/sitemap.xml copy).
// Static export requires explicitly static data routes.
export const dynamic = 'force-static';

// Indexable documents only, one URL each (language is chosen on the client).
// Personal results and the session story player stay out: the story route is
// a playback shell, not a page a searcher can read.
const STATIC_PATHS: { path: string; priority: number }[] = [
  { path: '', priority: 1 },
  ...GUIDE_SLUGS.map((path) => ({ path, priority: GUIDE_SITEMAP_PRIORITY[path] })),
];

export default function sitemap(): MetadataRoute.Sitemap {
  return STATIC_PATHS.map(({ path, priority }) => ({
    url: path ? `${SITE_URL}/${path}` : SITE_URL,
    changeFrequency: 'monthly',
    priority,
  }));
}
