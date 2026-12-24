import { describe, expect, it } from 'vitest';

import { genreName, languageName, resultsCopy } from './resultsCopy';

const en = resultsCopy('en');
const tr = resultsCopy('tr');

describe('results page text', () => {
  it('uses the right plural in English and keeps the noun singular in Turkish', () => {
    expect([en.films(1), en.films(1234), tr.films(1234)]).toEqual(['1 film', '1,234 films', '1.234 film']);
    expect([en.writtenReviews(1), en.writtenReviews(427)]).toEqual(['written review', 'written reviews']);
  });

  it('writes Turkish decades with the right suffix', () => {
    expect(['1950s', '1960s', '1970s', '1980s', '1990s', '2000s', '2010s', '2020s'].map((d) => tr.decadeFilms(d))).toEqual([
      '1950’lerin filmleri', '1960’ların filmleri', '1970’lerin filmleri', '1980’lerin filmleri',
      '1990’ların filmleri', '2000’lerin filmleri', '2010’ların filmleri', '2020’lerin filmleri',
    ]);
  });

  it('names genres and languages in the page language', () => {
    expect([genreName('tr', 'Science Fiction'), genreName('en', 'Drama'), genreName('tr', 'Something new')]).toEqual(['Bilim kurgu', 'Drama', 'Something new']);
    expect([languageName('en', 'ja'), languageName('tr', 'ja')]).toEqual(['Japanese', 'Japonca']);
  });

  it('has every Turkish line', () => {
    for (const [key, value] of Object.entries(tr)) {
      if (typeof value === 'string') expect(value, key).not.toBe((en as Record<string, unknown>)[key]);
    }
  });
});
