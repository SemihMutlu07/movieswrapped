import { describe, expect, it } from 'vitest';

import { DEFAULT_HREF, OG_SHARE_IMAGE, seoByLocale } from './seo';

describe('seo copy', () => {
  it('names Letterboxd Wrapped 2026 in EN and TR titles and descriptions', () => {
    for (const locale of ['en', 'tr'] as const) {
      expect(seoByLocale[locale].title).toContain('Letterboxd Wrapped 2026');
      expect(seoByLocale[locale].description).toContain('Letterboxd Wrapped 2026');
    }
    expect(seoByLocale.en.description).toMatch(/year-in-review/i);
    expect(seoByLocale.en.description).toMatch(/no password/i);
    expect(seoByLocale.en.description).toMatch(/not affiliated/i);
    expect(seoByLocale.tr.description).toContain('Letterboxd Wrapped Türkçe');
    expect(seoByLocale.tr.description).toMatch(/şifre yok/i);
    expect(seoByLocale.tr.description).toMatch(/bağlantılı değildir/i);
  });

  it('uses one language-free home URL and a space-free share image', () => {
    expect(DEFAULT_HREF).toBe('/');
    expect(OG_SHARE_IMAGE).not.toMatch(/\s/);
  });
});
