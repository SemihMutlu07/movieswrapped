import type { MetadataRoute } from 'next';

import { GUIDE_PATHS, GUIDE_SITEMAP_PRIORITY, GUIDE_SLUGS, guideLanguages } from '@/lib/guides';
import { SITE_URL } from '@/lib/seo';

// Source of truth for /sitemap.xml (no public/sitemap.xml copy).
// Static export requires explicitly static data routes.
export const dynamic = 'force-static';

// Indexable documents only. Pages have one URL each (language is chosen on
// the client), except the three guides, which have a URL per language linked
// with hreflang. Personal results and the session story player stay out: the
// story route is a playback shell, not a page a searcher can read.
export default function sitemap(): MetadataRoute.Sitemap {
  const absolute = (languages: Record<string, string>) =>
    Object.fromEntries(Object.entries(languages).map(([key, path]) => [key, `${SITE_URL}${path}`]));

  const guides: MetadataRoute.Sitemap = GUIDE_SLUGS.flatMap((slug) =>
    (['en', 'tr'] as const).map((locale) => ({
      url: `${SITE_URL}${GUIDE_PATHS[slug][locale]}`,
      changeFrequency: 'monthly' as const,
      priority: GUIDE_SITEMAP_PRIORITY[slug],
      alternates: { languages: absolute(guideLanguages(slug)) },
    })),
  );

  return [{ url: SITE_URL, changeFrequency: 'monthly', priority: 1 }, ...guides];
}
