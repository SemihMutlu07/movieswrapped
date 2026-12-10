import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import sitemap from '@/app/sitemap';
import { GUIDE_PATHS, GUIDE_SLUGS, getGuide, guideForPath, guideJsonLd, guideMetadata } from '@/lib/guides';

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
    expect(urls).toContain('https://movieswrapped.com');
    expect(urls).toContain('https://movieswrapped.com/letterboxd-wrapped');
    expect(urls).toContain('https://movieswrapped.com/cinema-scale');
    expect(urls).toContain('https://movieswrapped.com/export-letterboxd-data');
    expect(urls).toContain('https://movieswrapped.com/letterboxd-wrapped-nedir');
    expect(urls).toContain('https://movieswrapped.com/letterboxd-verisi-disa-aktarma');
    expect(urls).toContain('https://movieswrapped.com/sinema-olcegi');
    expect(urls).toContain('https://movieswrapped.com/join');
    expect(urls).toContain('https://movieswrapped.com/upload');
    expect(urls.some((url) => url.includes('/story'))).toBe(false);
    expect(urls.some((url) => url.includes('/year'))).toBe(false);
    expect(urls.some((url) => url.includes('/u/'))).toBe(false);
    // No locale prefixes anywhere.
    expect(urls.some((url) => /\/(en|tr)(\/|$)/.test(url))).toBe(false);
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
  });

  it('answers Letterboxd Wrapped questions in both languages and links the live tools', () => {
    for (const locale of ['en', 'tr'] as const) {
      const guide = getGuide(locale, 'letterboxd-wrapped');
      expect(guide.h1).toContain('Letterboxd Wrapped');
      expect(guide.h1).toContain('2026');
      expect(guide.metaTitle.toLowerCase()).toContain('letterboxd wrapped');
      const text = [guide.lede, ...guide.faqs.flatMap((item) => [item.question, item.answer])].join('\n');
      expect(text).toMatch(/password|şifre/i);
      expect(text).toMatch(/free|ücretsiz/i);
      expect(text).toMatch(/not affiliated|bağlantılı değildir/i);
      expect(text).toContain('https://movieswrapped.com/upload');
      expect(text).toContain('https://movieswrapped.com/join');
      expect(text).not.toMatch(/movieswrapped\.com\/(en|tr)(\/|\s|$)/);
      expect(guide.links?.map((link) => link.href)).toEqual(
        locale === 'en'
          ? ['/join', '/upload', '/letterboxd-wrapped-nedir']
          : ['/join', '/upload', '/letterboxd-wrapped'],
      );
    }
    expect(getGuide('tr', 'letterboxd-wrapped').h1).toContain('Türkçe');
  });

  it('points llms.txt at every guide and keeps the English headlines in llms-full.txt', () => {
    const root = resolve(__dirname, '../../public');
    const llms = readFileSync(resolve(root, 'llms.txt'), 'utf8');
    const full = readFileSync(resolve(root, 'llms-full.txt'), 'utf8');
    for (const slug of GUIDE_SLUGS) {
      expect(llms).toContain(`https://movieswrapped.com${GUIDE_PATHS[slug].en})`);
      expect(llms).toContain(`https://movieswrapped.com${GUIDE_PATHS[slug].tr})`);
      expect(full).toContain(getGuide('en', slug).h1);
    }
    expect(llms).toContain('Letterboxd Wrapped Türkçe');
    expect(llms).toMatch(/password/i);
    expect(llms).toContain('https://movieswrapped.com/upload');
    expect(llms).toContain('https://movieswrapped.com/join');
    expect(full).not.toContain('movieswrapped.com/en');
    expect(full).not.toContain('movieswrapped.com/tr');
  });
});
