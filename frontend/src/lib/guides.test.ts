import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import sitemap from '@/app/sitemap';
import { GUIDE_PATHS, GUIDE_SLUGS, getGuide, guideForPath, guideJsonLd, guideMetadata } from '@/lib/guides';
import { renderLlmsFull, renderLlmsTxt } from '@/lib/llms';

describe('guide documents', () => {
  it('publishes the same slugs in English and Turkish with matching FAQ schema', () => {
    for (const slug of GUIDE_SLUGS) {
      for (const locale of ['en', 'tr'] as const) {
        const guide = getGuide(locale, slug);
        expect(guide.h1.length).toBeGreaterThan(8);
        expect(guide.description.length).toBeGreaterThan(40);
        expect(guide.faqs.length).toBeGreaterThan(2);
        const questions = guideJsonLd(locale, slug)['@graph']
          .filter((node) => node['@type'] === 'FAQPage')
          .flatMap((node) => node.mainEntity as { name: string }[]);
        expect(questions.map((item) => item.name)).toEqual(guide.faqs.map((item) => item.question));
      }
    }
  });

  it('lists guide URLs in the sitemap and leaves the story player out', () => {
    const urls = sitemap().map((entry) => entry.url);
    expect(urls).toContain('https://movieswrapped.com/join');
    expect(urls).not.toContain('https://movieswrapped.com');
    expect(urls).toContain('https://movieswrapped.com/letterboxd-wrapped');
    expect(urls).toContain('https://movieswrapped.com/letterboxd-wrapped-alternatives');
    expect(urls).toContain('https://movieswrapped.com/cinema-scale');
    expect(urls).toContain('https://movieswrapped.com/export-letterboxd-data');
    expect(urls).toContain('https://movieswrapped.com/letterboxd-wrapped-nedir');
    expect(urls).toContain('https://movieswrapped.com/letterboxd-wrapped-alternatifleri');
    expect(urls).toContain('https://movieswrapped.com/letterboxd-verisi-disa-aktarma');
    expect(urls).toContain('https://movieswrapped.com/sinema-olcegi');
    expect(urls.some((url) => url.includes('/story'))).toBe(false);
    expect(urls.some((url) => url.includes('/en'))).toBe(false);
    expect(new Set(urls).size).toBe(urls.length);
    const turkish = sitemap().find((entry) => entry.url.endsWith('/sinema-olcegi'));
    expect(turkish?.alternates?.languages).toEqual({
      en: 'https://movieswrapped.com/cinema-scale',
      tr: 'https://movieswrapped.com/sinema-olcegi',
      'x-default': 'https://movieswrapped.com/cinema-scale',
    });
  });

  it('gives each guide language its own canonical, linked with hreflang', () => {
    const tr = guideMetadata('tr', 'letterboxd-wrapped');
    expect(tr.alternates?.canonical).toBe('/letterboxd-wrapped-nedir');
    expect(tr.alternates?.languages).toEqual({
      en: '/letterboxd-wrapped',
      tr: '/letterboxd-wrapped-nedir',
      'x-default': '/letterboxd-wrapped',
    });
    expect(guideMetadata('en', 'letterboxd-wrapped').alternates?.canonical).toBe('/letterboxd-wrapped');
    expect(guideForPath('/sinema-olcegi/')).toEqual({ slug: 'cinema-scale', locale: 'tr' });
    expect(guideForPath('/cinema-scale')).toEqual({ slug: 'cinema-scale', locale: 'en' });
    expect(guideForPath('/join')).toBeNull();
    expect(guideMetadata('en', 'letterboxd-wrapped-alternatives').alternates?.canonical).toBe(
      '/letterboxd-wrapped-alternatives',
    );
    expect(guideMetadata('tr', 'letterboxd-wrapped-alternatives').alternates?.canonical).toBe(
      '/letterboxd-wrapped-alternatifleri',
    );
    expect(guideForPath('/letterboxd-wrapped-alternatives')).toEqual({
      slug: 'letterboxd-wrapped-alternatives',
      locale: 'en',
    });
  });

  it('leads the alternatives comparison with works-now, no CSV, and the official January 4 date', () => {
    const en = getGuide('en', 'letterboxd-wrapped-alternatives');
    const text = JSON.stringify(en);
    expect(en.h1).toBe('Letterboxd Wrapped alternatives');
    expect(text).toMatch(/works now/i);
    expect(text).toMatch(/no CSV export/i);
    expect(text).toContain('4 January 2027');
    expect(text).toMatch(/not affiliated/i);
    expect(text).not.toMatch(/Superwrapped|Letterboxd Rewind|Kinolog|Reelquill|letterboxdwrapped\.app/i);
    const graph = guideJsonLd('en', 'letterboxd-wrapped-alternatives')['@graph'] as { '@type': string }[];
    expect(graph.map((node) => node['@type'])).toEqual(['WebPage', 'BreadcrumbList', 'Article', 'FAQPage']);
    expect(guideJsonLd('en', 'letterboxd-wrapped')['@graph'].some((node) => node['@type'] === 'WebPage')).toBe(
      false,
    );
  });

  it('points llms.txt at every guide and keeps the public files in sync', () => {
    const root = resolve(__dirname, '../../public');
    const llms = readFileSync(resolve(root, 'llms.txt'), 'utf8');
    const full = readFileSync(resolve(root, 'llms-full.txt'), 'utf8');
    expect(llms).toBe(renderLlmsTxt());
    expect(full).toBe(renderLlmsFull());
    for (const slug of GUIDE_SLUGS) {
      expect(llms).toContain(`https://movieswrapped.com${GUIDE_PATHS[slug].en})`);
      expect(llms).toContain(`https://movieswrapped.com${GUIDE_PATHS[slug].tr})`);
      expect(full).toContain(getGuide('en', slug).h1);
    }
    expect(JSON.stringify(getGuide('en', 'letterboxd-wrapped'))).not.toContain('movieswrapped.com/en');
    expect(JSON.stringify(getGuide('tr', 'export-letterboxd-data'))).not.toContain('movieswrapped.com/tr');
    expect(llms).toContain('works now');
    expect(llms).toContain('No CSV export');
    expect(llms).toContain('https://movieswrapped.com/letterboxd-wrapped-alternatives');
    expect(llms).toContain('4 January');
    expect(llms).toMatch(/not affiliated/i);
    expect(full).toContain('Movies Wrapped works now with a public Letterboxd username');
    expect(full).toContain('Letterboxd Wrapped alternatives');
  });
});
