import { describe, expect, it } from 'vitest';

import { metadata as yearMetadata } from '@/app/(site)/year/page';
import robots from '@/app/robots';
import { generateMetadata } from '@/app/u/[username]/page';

describe('discoverability', () => {
  it('lets answer-engine crawlers read the public pages', () => {
    const body = robots();
    const rules = Array.isArray(body.rules) ? body.rules : [body.rules];
    const agents = rules.flatMap((rule) =>
      Array.isArray(rule.userAgent) ? rule.userAgent : [rule.userAgent],
    );
    for (const bot of ['GPTBot', 'Google-Extended', 'PerplexityBot', 'Perplexity-User', 'ClaudeBot', 'Claude-SearchBot']) {
      expect(agents).toContain(bot);
    }
    const star = rules.find((rule) => rule.userAgent === '*');
    expect(star?.allow).toBe('/');
    // Diaries are noindex in HTML. Disallowing them would hide that tag.
    expect(star?.disallow).toEqual(['/api/', '/results']);
    expect(body.sitemap).toBe('https://movieswrapped.com/sitemap.xml');
  });

  it('noindexes a person’s diary and the year lookup', async () => {
    expect(yearMetadata.robots).toMatchObject({ index: false, follow: true });
    const prepared = await generateMetadata({ params: Promise.resolve({ username: 'semihmutsuz' }) });
    expect(prepared.robots).toMatchObject({ index: false, follow: true });
    expect(prepared.alternates?.canonical).toBe('/u/semihmutsuz');
    expect(prepared.title).toContain('semihmutsuz');
  });
});
