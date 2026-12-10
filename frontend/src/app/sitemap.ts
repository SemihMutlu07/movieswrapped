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

  // /year and /u/* stay out: those diaries are noindex (see the page metadata).
  // / is the tool. Until Dec 31, 2026 Netlify 302s / to /join, so /join is the
  // URL crawlers actually receive and /upload is where the ZIP tool stays.
  return [
    { url: SITE_URL, changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE_URL}/join`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${SITE_URL}/upload`, changeFrequency: 'monthly', priority: 0.8 },
    ...guides,
  ];
}
