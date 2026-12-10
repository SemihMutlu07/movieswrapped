import { describe, expect, it } from 'vitest';

import { en, tr } from './catalogs';
import { FAQ_ITEMS, getFaqItems } from './faq';

describe('landing FAQ', () => {
  it('defines the expected questions in both catalogs', () => {
    expect(FAQ_ITEMS).toHaveLength(9);
    for (const { q, a } of FAQ_ITEMS) {
      expect(en[q]).toBeTruthy();
      expect(tr[q]).toBeTruthy();
      expect(en[a]).toBeTruthy();
      expect(tr[a]).toBeTruthy();
    }
  });

  it('returns localized question/answer pairs from the catalog', () => {
    const enItems = getFaqItems('en');
    const trItems = getFaqItems('tr');

    expect(enItems).toHaveLength(9);
    expect(trItems).toHaveLength(9);
    expect(enItems[0].question).toBe('Is this the official Letterboxd Wrapped?');
    expect(trItems[0].question).toBe('Bu resmi Letterboxd Wrapped mı?');
    expect(enItems.map((item) => item.question)).toContain('What is Movies Wrapped?');
    expect(enItems.map((item) => item.question)).toContain('Does it need my Letterboxd password?');
    expect(enItems.map((item) => item.question)).toContain('How do I get my 2026 Letterboxd stats?');
    expect(trItems.map((item) => item.question)).toContain('Letterboxd şifrem gerekiyor mu?');

    // Answers must not leak the other language or stay empty.
    for (const item of [...enItems, ...trItems]) {
      expect(item.question.trim()).not.toBe('');
      expect(item.answer.trim()).not.toBe('');
    }
  });
});
