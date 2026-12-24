import { existsSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { LANDING_LOCALES, landingMetadata, landingOgImage } from './landings';

describe('landing preview images', () => {
  it.each(LANDING_LOCALES)('%s has its own image file, used for Open Graph and X', (locale) => {
    const image = landingOgImage(locale);
    expect(existsSync(`public${image}`)).toBe(true);
    const meta = landingMetadata(locale);
    expect(JSON.stringify(meta.openGraph)).toContain(image);
    expect(JSON.stringify(meta.twitter)).toContain(image);
  });

  it('never repeats an image between languages', () => {
    expect(new Set(LANDING_LOCALES.map(landingOgImage)).size).toBe(LANDING_LOCALES.length);
  });
});
