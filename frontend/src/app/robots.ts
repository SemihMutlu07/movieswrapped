import type { MetadataRoute } from 'next';

import { SITE_URL } from '@/lib/seo';

// Source of truth for /robots.txt (no public/robots.txt copy).
// Static export requires explicitly static data routes.
export const dynamic = 'force-static';

export default function robots(): MetadataRoute.Robots {
  const siteUrl = SITE_URL;

  // Personal results pages must never be indexed — they contain a user's
  // private Letterboxd analysis. /year and /u/* are noindex in their own
  // HTML (a diary is one person's films) but stay crawlable so Google can
  // see that tag. Disallowing them would hide the noindex.
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/results'],
      },
      // AI answer-engine / LLM crawlers — explicit allow (AEO). Results
      // pages stay disallowed for them too.
      // GrokBot and xAI-SearchBot are the tokens public crawler registries
      // report for xAI. As of 2026-10-12 xAI had not published an official
      // crawler user-agent, so these two lines are a request, not a contract.
      {
        userAgent: ['GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'ClaudeBot', 'Claude-User', 'Claude-SearchBot', 'anthropic-ai', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'CCBot', 'cohere-ai', 'meta-externalagent', 'Bytespider', 'Applebot-Extended', 'Amazonbot', 'DuckAssistBot', 'YouBot', 'Googlebot', 'Bingbot', 'GrokBot', 'xAI-SearchBot'],
        allow: '/',
        disallow: ['/api/', '/results'],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
