import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import sitemap from '@/app/sitemap';
import {
  ENGLISH_LANDING_PATH,
  HREFLANG,
  LANDING_LOCALES,
  LANDING_PATHS,
  LANDING_SLUG,
  getLanding,
  landingFromSlug,
  landingJsonLd,
  landingLanguages,
  landingMetadata,
} from '@/lib/landings';

const MARK: Record<(typeof LANDING_LOCALES)[number], string> = {
  en: 'fan-made',
  tr: 'hayran',
  'zh-TW': '影迷',
  es: 'fans',
  id: 'penggemar',
  'pt-BR': 'fãs',
};

describe('language landings', () => {
  it('gives each language its own canonical and a shared hreflang map', () => {
    const languages = landingLanguages();
    expect(languages['x-default']).toBe('/join');
    expect(ENGLISH_LANDING_PATH).toBe('/join');
    for (const locale of LANDING_LOCALES) {
      const copy = getLanding(locale);
      const meta = landingMetadata(locale);
      expect(meta.alternates?.canonical).toBe(LANDING_PATHS[locale]);
      expect(meta.alternates?.languages).toEqual(languages);
      expect(languages[HREFLANG[locale]]).toBe(LANDING_PATHS[locale]);
      expect(copy.h1).toContain('Letterboxd Wrapped 2026');
      expect(copy.disclaimer).toContain('Letterboxd');
      expect(copy.disclaimer).toContain(MARK[locale]);
      expect(copy.faqs).toHaveLength(6);
      expect(copy.description.length).toBeGreaterThan(80);
      expect(copy.description.length).toBeLessThan(220);
      if (locale !== 'en') expect(copy.lede).not.toBe(getLanding('en').lede);
    }
    expect(new Set(Object.values(LANDING_PATHS)).size).toBe(LANDING_LOCALES.length);
  });

  it('keeps FAQ schema identical to the visible questions', () => {
    for (const locale of LANDING_LOCALES) {
      const copy = getLanding(locale);
      const graph = landingJsonLd(locale)['@graph'] as { '@type': string; mainEntity?: { name: string; acceptedAnswer: { text: string } }[]; alternateName?: string[] }[];
      const faq = graph.find((node) => node['@type'] === 'FAQPage');
      const app = graph.find((node) => node['@type'] === 'WebApplication');
      expect(faq?.mainEntity?.map((item) => item.name)).toEqual(copy.faqs.map((item) => item.question));
      expect(faq?.mainEntity?.map((item) => item.acceptedAnswer.text)).toEqual(copy.faqs.map((item) => item.answer));
      expect(app?.alternateName).toEqual(copy.alternateName);
    }
  });

  it('lists every landing in the sitemap and leaves personal pages out', () => {
    const urls = sitemap().map((entry) => entry.url);
    for (const locale of LANDING_LOCALES) {
      expect(urls).toContain(`https://movieswrapped.com${LANDING_PATHS[locale]}`);
    }
    expect(urls).not.toContain('https://movieswrapped.com');
    for (const blocked of ['/results', '/year', '/story', '/lab', '/upload']) {
      expect(urls.some((url) => url.includes(blocked))).toBe(false);
    }
    const spanish = sitemap().find((entry) => entry.url.endsWith('/es'));
    expect(spanish?.alternates?.languages?.['zh-Hant-TW']).toBe('https://movieswrapped.com/zh-tw');
    expect(spanish?.alternates?.languages?.['x-default']).toBe('https://movieswrapped.com/join');
  });

  it('sends readers to the signup in their own language', () => {
    for (const locale of LANDING_LOCALES) {
      const text = JSON.stringify(getLanding(locale));
      expect(text).toContain(`https://movieswrapped.com${LANDING_PATHS[locale]}`);
      if (locale !== 'en') expect(text).not.toContain('movieswrapped.com/join');
    }
  });

  it('round-trips the non-English slugs', () => {
    expect(landingFromSlug('en')).toBeNull();
    expect(landingFromSlug('zh-tw')).toBe('zh-TW');
    expect(landingFromSlug('pt-br')).toBe('pt-BR');
    for (const [locale, slug] of Object.entries(LANDING_SLUG)) {
      expect(landingFromSlug(slug)).toBe(locale);
      expect(LANDING_PATHS[locale as keyof typeof LANDING_PATHS]).toBe(`/${slug}`);
    }
  });

  it('matches the Netlify homepage redirect', () => {
    const netlify = readFileSync(resolve(__dirname, '../../../netlify.toml'), 'utf8');
    expect(netlify).toMatch(/from = "\/"\s+to = "\/join"\s+status = 302/);
    expect(netlify).toMatch(/from = "\/en"\s+to = "\/join"\s+status = 301/);
    expect(netlify).not.toMatch(/from = "\/tr"\s+to = "\/"/);
    // A trailing-slash rule also matches the path without the slash on
    // Netlify, so "/tr/" → "/tr" is a redirect loop. /tr/* would also swallow
    // /tr, so that path is a rewrite to the file instead.
    for (const path of ['/tr', '/es', '/zh-tw', '/id', '/pt-br']) {
      expect(netlify).not.toMatch(new RegExp(`from = "${path}/"\\s+to = "${path}"\\s`));
    }
    expect(netlify).toMatch(/from = "\/tr"\s+to = "\/tr\.html"\s+status = 200/);
    expect(netlify).toMatch(/from = "\/tr\/"\s+to = "\/tr\.html"\s+status = 200/);
  });

  it('leaves /lab/2026 wrap files unredirected on this preview branch', () => {
    const netlify = readFileSync(resolve(__dirname, '../../../netlify.toml'), 'utf8');
    expect(netlify).not.toMatch(/from = "\/lab"\s+to = "\/join"/);
    expect(netlify).not.toMatch(/from = "\/lab\/\*"\s+to = "\/join"/);
    expect(netlify).toMatch(/from = "\/lab\.txt"\s+to = "\/join"\s+status = 302/);
    expect(netlify).toMatch(/from = "\/year"\s+to = "\/join"\s+status = 302/);
    expect(netlify).toMatch(/from = "\/year\.txt"\s+to = "\/join"\s+status = 302/);
    expect(netlify).toMatch(/from = "\/u\/\*"\s+to = "\/join"\s+status = 302/);
    expect(netlify).toMatch(/from = "\/story"\s+to = "\/join"\s+status = 302/);
    expect(netlify).toMatch(/from = "\/story\.txt"\s+to = "\/join"\s+status = 302/);
    expect(netlify).toMatch(/from = "\/dev\/\*"\s+to = "\/join"\s+status = 302/);
    expect(netlify).toMatch(/from = "\/"\s+to = "\/join"\s+status = 302/);
  });
});
