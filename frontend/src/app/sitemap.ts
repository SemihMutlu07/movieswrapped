import type { MetadataRoute } from 'next';

import { GUIDE_PATHS, GUIDE_SITEMAP_PRIORITY, GUIDE_SLUGS, guideLanguages } from '@/lib/guides';
import { LANDING_LOCALES, LANDING_PATHS, landingLanguages } from '@/lib/landings';
import { SITE_URL } from '@/lib/seo';

// Source of truth for /sitemap.xml (no public/sitemap.xml copy).
// Static export requires explicitly static data routes.
export const dynamic = 'force-static';

// Indexable documents: language landings, the guides, and privacy.
// `/` is a 302 to /join until 31 Dec 2026, so it is not listed.
// Personal diaries (/year, /u), results, and the story player stay out.
export default function sitemap(): MetadataRoute.Sitemap {
  const absolute = (languages: Record<string, string>) =>
    Object.fromEntries(Object.entries(languages).map(([key, path]) => [key, `${SITE_URL}${path}`]));

  const landingHreflang = absolute(landingLanguages());
  const landings: MetadataRoute.Sitemap = LANDING_LOCALES.map((locale) => ({
    url: `${SITE_URL}${LANDING_PATHS[locale]}`,
    changeFrequency: 'weekly' as const,
    priority: locale === 'en' ? 1 : 0.9,
    alternates: { languages: landingHreflang },
  }));

  const guides: MetadataRoute.Sitemap = GUIDE_SLUGS.flatMap((slug) =>
    (['en', 'tr'] as const).map((locale) => ({
      url: `${SITE_URL}${GUIDE_PATHS[slug][locale]}`,
      changeFrequency: 'monthly' as const,
      priority: GUIDE_SITEMAP_PRIORITY[slug],
      alternates: { languages: absolute(guideLanguages(slug)) },
    })),
  );

  return [
    ...landings,
    ...guides,
    { url: `${SITE_URL}/privacy`, changeFrequency: 'yearly', priority: 0.3 },
  ];
}
