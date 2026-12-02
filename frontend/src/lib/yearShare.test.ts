import { describe, expect, it } from 'vitest';

import { yearOgImagePath, yearShareDescription, yearShareTitle } from './yearShare';

describe('year share copy', () => {
  it('names the count, range, and average without a rewatch figure', () => {
    const stats = {
      username: 'semihmutsuz',
      entryCount: 165,
      averageRating: 3.36,
      busiestMonth: '2026-08',
      firstWatch: '2026-01-01',
      lastWatch: '2026-11-29',
    };
    expect(yearShareTitle(stats)).toBe('@semihmutsuz · 165 films in 2026');
    expect(yearShareDescription(stats)).toBe(
      '165 diary entries. 2026-01-01 to 2026-11-29. Average 3.36. Busiest month 2026-08.',
    );
    expect(yearShareDescription(stats).toLowerCase()).not.toContain('rewatch');
    expect(yearOgImagePath('semihmutsuz')).toBe('/year-og/semihmutsuz.png');
  });

  it('uses a singular film and an empty-year line', () => {
    expect(yearShareTitle({
      username: 'ada',
      entryCount: 1,
      averageRating: 5,
      busiestMonth: '2026-01',
      firstWatch: '2026-01-02',
      lastWatch: '2026-01-02',
    })).toBe('@ada · 1 film in 2026');
    expect(yearShareDescription({
      username: 'aybercus',
      entryCount: 0,
      averageRating: null,
      busiestMonth: null,
      firstWatch: null,
      lastWatch: null,
    })).toMatch(/no 2026 diary entries/);
  });
});
