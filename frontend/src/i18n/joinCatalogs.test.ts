import { describe, expect, it } from 'vitest';

import { LANDING_PATHS } from '@/lib/landings';
import { en } from './catalogs';
import { JOIN_PATHS, joinCatalogs, joinLocales } from './joinCatalogs';

const slots = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

describe('signup copy for the landing languages', () => {
  it('covers every join key with the same placeholders', () => {
    const keys = Object.keys(en).filter((key) => key.startsWith('join.')) as (keyof typeof en)[];
    for (const locale of joinLocales) {
      const copy = joinCatalogs[locale] as Record<string, string>;
      expect(Object.keys(copy).sort()).toEqual([...keys].sort());
      for (const key of keys) {
        expect(copy[key].trim(), `${locale} ${key}`).not.toBe('');
        expect(slots(copy[key]), `${locale} ${key}`).toEqual(slots(en[key]));
      }
    }
  });

  it('keeps invite paths in step with the landings', () => {
    expect(JOIN_PATHS).toEqual(LANDING_PATHS);
  });
});
