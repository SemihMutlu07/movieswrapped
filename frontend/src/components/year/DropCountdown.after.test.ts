import { describe, expect, it } from 'vitest';

import { en } from '@/i18n/catalogs';
import { AFTER_DROP, DROP_AT, dropKey } from './DropCountdown';

describe('after-drop signup copy', () => {
  it('swaps only after the drop, and every swapped text drops the date', () => {
    expect(dropKey('join.subtitle', false)).toBe('join.subtitle');
    expect(dropKey('join.subtitle', true)).toBe('join.after.subtitle');
    expect(dropKey('join.title', true)).toBe('join.title');
    for (const key of Object.values(AFTER_DROP)) {
      expect(en[key!]).not.toMatch(/January 1|Jan 1|December 31|Dec 31/);
    }
    expect(DROP_AT).toBe(Date.parse('2027-01-01T00:00:00+03:00'));
  });
});
